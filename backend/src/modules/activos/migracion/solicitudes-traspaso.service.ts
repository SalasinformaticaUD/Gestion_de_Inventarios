import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';
import { bloquearElemento } from '../domain/bloquear-elemento';
import { BadRequestException, ConflictException, Injectable, OnModuleInit } from '@nestjs/common';
import { Prisma, RegistroImportacion } from '@prisma/client';
import { createHash } from 'node:crypto';
import { PrismaService } from '../../../prisma/prisma.service';
import { StorageService } from '../../../platform/storage/storage.service';
import { AuditService } from '../../../platform/audit/audit.service';
import { AdaptadoresImportacionService } from '../../../platform/importaciones/adaptadores-importacion.service';
import type { ContextoImportacion, FilaFuente, ValidacionFila } from '../../../platform/importaciones/importaciones.contract';
import { leerSolicitudTraspaso } from './leer-solicitud-traspaso';
import { normalizarPlaca } from '../domain/normalizar-placa';
import { correspondenciaSolicitudVigente, seleccionDatosTecnicos } from '../domain/identidad-tecnica-elemento';
const json = (v: unknown) => JSON.parse(JSON.stringify(v)) as Prisma.InputJsonObject;
@Injectable()
export class SolicitudesTraspasoService implements OnModuleInit {
  readonly fuente: string = 'SOLICITUD_TRASPASO_HISTORICA'; readonly version = '1';
  constructor(private readonly db: PrismaService, private readonly storage: StorageService, private readonly audit: AuditService, private readonly adaptadores: AdaptadoresImportacionService) {}
  protected readonly extension: string = '.docx';
  protected leerModelo(contenido: Buffer): Promise<Omit<Awaited<ReturnType<typeof leerSolicitudTraspaso>>, 'fechaAprobacionPlantilla'> & { fechaAprobacionPlantilla: string | null }> { return leerSolicitudTraspaso(contenido); }
  onModuleInit() { this.adaptadores.registrar(this); }
  async validar(_fila: FilaFuente, _contexto: ContextoImportacion): Promise<ValidacionFila> { throw new BadRequestException({ codigo: 'USAR_INGRESO_SOLICITUD_DOCUMENTAL' }); }
  async incorporar(archivoId: string, actorId: string, usuario?: UsuarioCosmos) {
    const { archivo, contenido } = usuario ? await this.storage.leer(archivoId, actorId, usuario) : await this.storage.leerOriginalImportacion(archivoId, actorId);
    if (archivo.tipo !== 'IMPORTACION' || archivo.autorId !== actorId) throw new BadRequestException({ codigo: 'ARCHIVO_IMPORTACION_PROPIO_REQUERIDO' });
    if (archivo.extension !== this.extension) throw new BadRequestException({ codigo: 'FORMATO_SOLICITUD_INCORRECTO' });
    const sha = createHash('sha256').update(contenido).digest('hex');
    if (sha !== archivo.sha256) throw new ConflictException({ codigo: 'HUELLA_ORIGINAL_DISCORDANTE' });
    const modelo = await this.leerModelo(contenido);
    return this.db.$transaction(async tx => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${actorId + sha}, 0))::text`;
      const previa = await tx.importacion.findFirst({ where: { fuente: this.fuente, autorId: actorId, archivo: { sha256: sha } } });
      if (previa) return previa;
      const creada = await tx.importacion.create({ data: { archivoId, autorId: actorId, fuente: this.fuente, versionAdaptador: this.version, estado: 'PREPROCESADA', opciones: json({ ...modelo, bienes: undefined, sha256: sha, aplicacionPermitida: false }) } });
      const placas = new Map<string, number>();
      for (const bien of modelo.bienes) {
        const placa = normalizarPlaca(bien.placaOriginal);
        if (placa) placas.set(placa, (placas.get(placa) ?? 0) + 1);
      }
      const candidatos = await tx.elemento.findMany({ where: { placaNormalizada: { in: [...placas.keys()] } }, select: { id: true, placaNormalizada: true } });
      for (const b of modelo.bienes) {
        const placa = normalizarPlaca(b.placaOriginal); const matches = candidatos.filter(c => c.placaNormalizada === placa);
        const duplicada = placa !== null && (placas.get(placa) ?? 0) > 1;
        const cantidadPendiente = 'cantidad' in b && b.cantidad !== 1;
        await tx.registroImportacion.create({ data: { importacionId: creada.id, hoja: this.extension === '.pdf' ? `pdf/pagina/${(b as { pagina?: number }).pagina ?? 1}/tabla/${b.tabla}` : `word/document.xml/tabla/${b.tabla}`, fila: b.fila,
          valoresOriginales: json(b), valoresNormalizados: json({ ...b, placaNormalizada: placa, candidatos: matches, elementoId: matches.length === 1 && !duplicada ? matches[0].id : null }),
          clasificacion: cantidadPendiente || !placa ? 'INCOMPLETA' : duplicada ? 'DUPLICADA' : matches.length === 1 ? 'LISTA' : 'EN_CONFLICTO', motivos: cantidadPendiente ? ['CANTIDAD_REQUIERE_REVISION'] : matches.length === 1 && !duplicada ? ['INCORPORACION_SOLICITUD_NO_APLICACION'] : ['IDENTIDAD_REQUIERE_REVISION'] } });
      }
      await this.audit.registrar({ actorId, accion: 'IMPORT', entidad: 'Importacion', entidadId: creada.id, fuente: this.fuente, valoresDespues: { archivoId, sha256: sha, bienes: modelo.bienes.length, aplicacionPermitida: false } }, tx);
      return creada;
    });
  }
  async consolidar(registro: RegistroImportacion, contexto: ContextoImportacion, tx: Prisma.TransactionClient): Promise<Prisma.InputJsonObject> {
    if (registro.importacionId !== contexto.importacionId || registro.decision !== 'CONFIRMAR' || registro.decididoPor !== contexto.actorId || registro.clasificacion !== 'LISTA') throw new ConflictException({ codigo: 'REGISTRO_NO_CONFIRMADO_POR_ACTOR' });
    const v = registro.valoresNormalizados as Prisma.JsonObject;
    if (v.cantidad !== undefined && v.cantidad !== 1) throw new ConflictException({ codigo: 'CANTIDAD_REQUIERE_REVISION' });
    const revision = v.revisionVinculo as Prisma.JsonObject | undefined;
    if (typeof v.elementoId !== 'string') throw new ConflictException({ codigo: 'IDENTIDAD_REQUERIDA' });
    await bloquearElemento(tx, v.elementoId);
    if (revision) {
      const actual = await tx.elemento.findUnique({ where: { id: v.elementoId }, select: { id: true, placaNormalizada: true, ...seleccionDatosTecnicos } });
      const candidatos = typeof v.placaNormalizada === 'string' ? await tx.elemento.findMany({
        where: { placaNormalizada: v.placaNormalizada }, select: { id: true, placaNormalizada: true, ...seleccionDatosTecnicos },
      }) : [];
      if (!actual || !correspondenciaSolicitudVigente(actual, v.placaNormalizada, revision, candidatos)) {
        throw new ConflictException({ codigo: 'CORRESPONDENCIA_CAMBIO' });
      }
    } else {
      const matches = await tx.elemento.findMany({ where: { placaNormalizada: v.placaNormalizada as string }, select: { id: true } });
      if (matches.length !== 1 || matches[0].id !== v.elementoId) throw new ConflictException({ codigo: 'CORRESPONDENCIA_CAMBIO' });
    }
    return json({ solicitudId: contexto.importacionId, registroId: registro.id, elementoId: v.elementoId, archivoId: contexto.archivoId, hoja: registro.hoja, fila: registro.fila, estado: 'PENDIENTE_EVIDENCIA', operacionAplicada: false });
  }
}
