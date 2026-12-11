import { ConflictException, ForbiddenException, Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import type { Prisma, Trabajo } from '@prisma/client';
import { isDeepStrictEqual } from 'node:util';
import { PrismaService } from '../../../prisma/prisma.service';
import { JobsService } from '../../../platform/jobs/jobs.service';
import { JobsWorker, type ContextoTrabajo } from '../../../platform/jobs/jobs.worker';
import { StorageService } from '../../../platform/storage/storage.service';
import { AuditService } from '../../../platform/audit/audit.service';
import { AutorizacionCosmosService } from '../../../platform/auth/autorizacion-cosmos.service';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';
import { LaiService } from './lai.service';
import { RenderizadorLaiService, type InstantaneaLai } from './renderizador-lai.service';
import { parsearSolicitudLai, type SolicitudLai } from './generaciones-lai.dto';

@Injectable()
export class GeneracionesLaiService implements OnModuleInit {
  private readonly logger = new Logger(GeneracionesLaiService.name);
  constructor(private readonly prisma: PrismaService, private readonly jobs: JobsService, private readonly worker: JobsWorker,
    private readonly storage: StorageService, private readonly audit: AuditService, private readonly autorizacion: AutorizacionCosmosService,
    private readonly lai: LaiService, private readonly renderizador: RenderizadorLaiService) {}

  onModuleInit(): void { this.worker.registrar('LAI_GENERAR', (trabajo, contexto) => this.procesar(trabajo, contexto)); }

  async solicitar(entrada: unknown, usuario: UsuarioCosmos) {
    const solicitud = parsearSolicitudLai(entrada);
    this.autorizacion.exigirAulas(usuario, [solicitud.aulaId]);
    const aula = await this.prisma.ubicacion.findFirst({ where: { id: solicitud.aulaId, tipo: 'AULA' }, select: { id: true } });
    if (!aula) throw new NotFoundException({ codigo: 'AULA_NO_ENCONTRADA' });
    const plantilla = await this.renderizador.plantilla();
    const parametros = JSON.parse(JSON.stringify({ solicitud, plantilla })) as Record<string, unknown>;
    const trabajo = await this.jobs.encolar({ tipo: 'LAI_GENERAR', autorId: usuario.id, claveIdempotencia: solicitud.claveIdempotencia, parametros });
    if (!isDeepStrictEqual(trabajo.parametros, parametros)) throw new ConflictException({ codigo: 'CLAVE_LAI_CON_OTROS_PARAMETROS' });
    return this.consultar(trabajo.id, usuario);
  }

  private async propio(id: string, usuario: UsuarioCosmos) {
    const trabajo = await this.prisma.trabajo.findFirst({ where: { id, autorId: usuario.id, tipo: 'LAI_GENERAR' }, include: { generacionLai: true } });
    if (!trabajo) throw new NotFoundException({ codigo: 'GENERACION_LAI_NO_ENCONTRADA' });
    const { solicitud } = trabajo.parametros as unknown as { solicitud: SolicitudLai };
    this.autorizacion.exigirAulas(usuario, [solicitud.aulaId]);
    return trabajo;
  }

  async consultar(id: string, usuario: UsuarioCosmos) {
    const trabajo = await this.propio(id, usuario);
    const { solicitud, plantilla } = trabajo.parametros as unknown as { solicitud: SolicitudLai; plantilla: unknown };
    const instantanea = trabajo.generacionLai?.instantanea as unknown as InstantaneaLai | undefined;
    return { id: trabajo.id, estado: trabajo.estado, progreso: trabajo.progreso, errorCodigo: trabajo.errorCodigo,
      correlationId: trabajo.correlationId, creadoEn: trabajo.creadoEn, actorId: trabajo.autorId,
      resultadoArchivoId: trabajo.estado === 'COMPLETADO' ? trabajo.resultadoArchivoId : null,
      metadatos: { plantilla, fechaCorte: solicitud.fechaCorte, filtros: { aulaId: solicitud.aulaId },
        administrativos: solicitud.administrativos, secciones: solicitud.secciones,
        generadoEn: trabajo.generacionLai?.generadoEn ?? null, capturadaEn: instantanea?.capturadaEn ?? null,
        elementosIncluidos: instantanea?.elementosIncluidos.map((elemento) => elemento.id) ?? [],
        advertencias: instantanea?.previsualizacion.advertencias ?? [] } };
  }

  async descargar(id: string, usuario: UsuarioCosmos) {
    const trabajo = await this.propio(id, usuario);
    if (trabajo.estado !== 'COMPLETADO' || !trabajo.resultadoArchivoId) throw new ConflictException({ codigo: 'RESULTADO_NO_DISPONIBLE' });
    return this.storage.leer(trabajo.resultadoArchivoId, usuario.id, usuario);
  }

  private async procesar(trabajo: Trabajo, contexto: ContextoTrabajo) {
    const { solicitud, plantilla } = trabajo.parametros as unknown as { solicitud: SolicitudLai; plantilla: Awaited<ReturnType<RenderizadorLaiService['plantilla']>> };
    if (contexto.usuario) {
      if (!contexto.usuario.administrador && !contexto.usuario.permisos.has('DOCUMENTO_LAI_GENERAR')) {
        throw new ForbiddenException({ codigo: 'PERMISO_DOCUMENTO_INSUFICIENTE' });
      }
      this.autorizacion.exigirAulas(contexto.usuario, [solicitud.aulaId]);
    }
    const actual = await this.renderizador.plantilla();
    if (!isDeepStrictEqual(plantilla, actual)) throw new Error('VERSION_PLANTILLA_LAI_DISTINTA');
    const previo = await this.jobs.conLease(trabajo, (tx) => tx.trabajo.findUniqueOrThrow({ where: { id: trabajo.id }, include: { generacionLai: true } }));
    if (previo.resultadoArchivoId) return { resultadoArchivoId: previo.resultadoArchivoId };
    let registro = previo.generacionLai;
    if (!registro) {
      const captura = await this.lai.capturar(solicitud.aulaId, new Date(solicitud.fechaCorte));
      const instantanea: InstantaneaLai = { ...captura,
        previsualizacion: { ...captura.previsualizacion, fechaCorte: captura.previsualizacion.fechaCorte.toISOString() }, capturadaEn: new Date().toISOString() };
      registro = await this.jobs.conLease(trabajo, async (tx) => {
        const creada = await tx.generacionLai.upsert({ where: { trabajoId: trabajo.id }, update: {}, create: {
          trabajoId: trabajo.id, instantanea: JSON.parse(JSON.stringify(instantanea)) as Prisma.InputJsonObject,
          plantillaTipo: plantilla.tipo, plantillaVersion: plantilla.version, plantillaSha256: plantilla.sha256,
        } });
        await this.audit.registrar({ actorId: trabajo.autorId, accion: 'EXPORT', entidad: 'GeneracionLai', entidadId: trabajo.id,
          fuente: 'LAI', correlationId: trabajo.correlationId, valoresDespues: { aulaId: solicitud.aulaId, fechaCorte: solicitud.fechaCorte,
            plantilla, cantidad: instantanea.elementosIncluidos.length } }, tx);
        return creada;
      });
    }
    if (contexto.signal.aborted) throw new Error('LEASE_TRABAJO_PERDIDO');
    const contenido = await this.renderizador.renderizar(registro.instantanea as unknown as InstantaneaLai, solicitud, contexto.signal);
    await contexto.progreso(75);
    const archivo = await this.storage.guardar({ tipo: 'DOCUMENTO', autorId: trabajo.autorId,
      nombreOriginal: `BORRADOR-LAI-${solicitud.aulaId}-${solicitud.fechaCorte.slice(0, 10)}.xlsx`, contenido });
    try {
      if (contexto.signal.aborted) throw new Error('LEASE_TRABAJO_PERDIDO');
      await this.jobs.conLease(trabajo, async (tx) => {
        await tx.trabajo.update({ where: { id: trabajo.id }, data: { resultadoArchivoId: archivo.id } });
        await tx.generacionLai.update({ where: { trabajoId: trabajo.id }, data: { generadoEn: new Date() } });
        await this.audit.registrar({ actorId: trabajo.autorId, accion: 'EXPORT', entidad: 'GeneracionLai', entidadId: trabajo.id,
          fuente: 'LAI', correlationId: trabajo.correlationId, valoresDespues: { resultadoArchivoId: archivo.id, sha256: archivo.sha256 } }, tx);
      });
    } catch (error) {
      // Restrict preserva el archivo si la confirmación ocurrió y solo su respuesta se perdió.
      await this.storage.descartarNoAsociado(archivo.id, trabajo.autorId).catch(() => this.logger.warn(`Limpieza pendiente de resultado LAI ${archivo.id}`));
      throw error;
    }
    // JobsWorker solo declara COMPLETADO después de recibir un resultado persistido.
    return { resultadoArchivoId: archivo.id };
  }
}
