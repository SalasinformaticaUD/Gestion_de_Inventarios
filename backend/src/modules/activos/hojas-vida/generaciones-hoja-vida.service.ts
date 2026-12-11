import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { Prisma, type Trabajo } from '@prisma/client';
import { createHash, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { PrismaService } from '../../../prisma/prisma.service';
import { JobsService } from '../../../platform/jobs/jobs.service';
import {
  JobsWorker,
  type ContextoTrabajo,
} from '../../../platform/jobs/jobs.worker';
import { ejecutarWorker } from '../../../platform/jobs/ejecutar-worker';
import { StorageService } from '../../../platform/storage/storage.service';
import { guardarArchivoAsociado } from '../../../platform/storage/guardar-archivo-asociado';
import { AuditService } from '../../../platform/audit/audit.service';
import { DocumentosService } from '../../../platform/documentos/documentos.service';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';
import { HojasVidaService } from './hojas-vida.service';
import type { CapturaHojaVida } from './renderizador-hoja-vida';
const json = (v: unknown) =>
  JSON.parse(JSON.stringify(v)) as Prisma.InputJsonObject;
@Injectable()
export class GeneracionesHojaVidaService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: JobsService,
    private readonly worker: JobsWorker,
    private readonly storage: StorageService,
    private readonly audit: AuditService,
    private readonly hojas: HojasVidaService,
    private readonly documentos: DocumentosService,
  ) {}
  onModuleInit() {
    this.worker.registrar('HOJA_VIDA_GENERAR', (t, c) => this.procesar(t, c));
    this.documentos.registrar({
      tipo: 'HOJA_VIDA',
      tipoTrabajo: 'HOJA_VIDA_GENERAR',
      formato: 'PDF',
      permiso: 'DOCUMENTO_HOJA_VIDA_GENERAR',
      plantilla: () => this.plantilla(),
      solicitar: (e, u) => this.solicitar(e, u),
      consultar: (id, u) => this.consultar(id, u),
      descargar: (id, u) => this.descargar(id, u),
    });
  }
  private permiso(u: UsuarioCosmos) {
    if (!u.administrador && !u.permisos.has('DOCUMENTO_HOJA_VIDA_GENERAR'))
      throw new ForbiddenException({
        codigo: 'PERMISO_DOCUMENTO_INSUFICIENTE',
      });
  }
  async plantilla() {
    return {
      tipo: 'HOJA_VIDA',
      version: 'GL-PR-002-FR-007-pdf-r2',
      aprobacionInstitucional: false,
      sha256: createHash('sha256')
        .update(
          await readFile(join(__dirname, 'plantillas/referencia-original.pdf')),
        )
        .digest('hex'),
      encabezadoSha256: createHash('sha256')
        .update(await readFile(join(__dirname, 'plantillas/encabezado.png')))
        .digest('hex'),
    };
  }
  async solicitar(entrada: unknown, u: UsuarioCosmos) {
    this.permiso(u);
    const e = entrada as { elementoId?: unknown; claveIdempotencia?: unknown };
    if (
      !e ||
      typeof e !== 'object' ||
      Object.keys(e).some(
        (k) => !['elementoId', 'claveIdempotencia'].includes(k),
      ) ||
      typeof e.elementoId !== 'string' ||
      !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(e.elementoId) ||
      typeof e.claveIdempotencia !== 'string' ||
      !e.claveIdempotencia.trim() ||
      e.claveIdempotencia.length > 128
    )
      throw new BadRequestException({ codigo: 'SOLICITUD_HOJA_VIDA_INVALIDA' });
    const hash = createHash('sha256')
      .update(`HOJA_VIDA_GENERAR\0${u.id}\0${e.claveIdempotencia.trim()}`)
      .digest('hex');
    const previo = await this.prisma.trabajo.findUnique({
      where: { claveIdempotencia: hash },
    });
    if (previo) {
      if (
        (previo.parametros as { elementoId: string }).elementoId !==
        e.elementoId
      )
        throw new ConflictException({
          codigo: 'CLAVE_HOJA_VIDA_CON_OTROS_PARAMETROS',
        });
      return this.consultar(previo.id, u);
    }
    const vista = await this.hojas.capturarDocumental(
      e.elementoId,
      u.administrador || u.aulas.has('*') ? undefined : [...u.aulas],
    );
    if (!vista.documento)
      throw new ConflictException({
        codigo: 'ELEMENTO_NO_ELEGIBLE_HOJA_VIDA',
        causas: vista.evaluacion.causas,
      });
    const plantilla = await this.plantilla();
    const fotografiaBase64 = vista.fotografiaArchivoId
      ? (
          await this.storage.leerBinarioDocumental(
            vista.fotografiaArchivoId,
            true,
          )
        ).contenido.toString('base64')
      : '';
    const instantanea = {
      documento: vista.documento,
      datosTecnicos: vista.datosTecnicos,
      fotografiaBase64,
      capturadaEn: new Date().toISOString(),
      plantilla,
    };
    if (Buffer.byteLength(JSON.stringify(instantanea)) > 16 * 1024 * 1024)
      throw new BadRequestException({
        codigo: 'INSTANTANEA_HOJA_VIDA_DEMASIADO_GRANDE',
      });
    const t = await this.prisma.$transaction(async (tx) => {
      const trabajo = await tx.trabajo.upsert({
        where: { claveIdempotencia: hash },
        update: {},
        create: {
          tipo: 'HOJA_VIDA_GENERAR',
          autorId: u.id,
          parametros: { elementoId: e.elementoId as string },
          claveIdempotencia: hash,
          correlationId: randomUUID(),
        },
      });
      if (
        (trabajo.parametros as { elementoId: string }).elementoId !==
        e.elementoId
      )
        throw new ConflictException({
          codigo: 'CLAVE_HOJA_VIDA_CON_OTROS_PARAMETROS',
        });
      await tx.generacionDocumento.upsert({
        where: { trabajoId: trabajo.id },
        update: {},
        create: {
          trabajoId: trabajo.id,
          tipo: 'HOJA_VIDA',
          instantanea: json(instantanea),
          filtros: { elementoId: e.elementoId as string },
          elementosIncluidos: [e.elementoId as string],
          ambitos: {
            aulas: vista.aulaId ? [vista.aulaId] : [],
            global: !vista.aulaId,
          },
        },
      });
      return trabajo;
    });
    return this.consultar(t.id, u);
  }
  private async propio(id: string, u: UsuarioCosmos) {
    this.permiso(u);
    const t = await this.prisma.trabajo.findFirst({
      where: { id, autorId: u.id, tipo: 'HOJA_VIDA_GENERAR' },
      include: { generacionDocumento: true },
    });
    if (!t?.generacionDocumento)
      throw new NotFoundException({
        codigo: 'GENERACION_HOJA_VIDA_NO_ENCONTRADA',
      });
    const a = t.generacionDocumento.ambitos as {
      aulas: string[];
      global: boolean;
    };
    if (
      !u.administrador &&
      (a.global ||
        (!u.aulas.has('*') && a.aulas.some((id) => !u.aulas.has(id))))
    )
      throw new ForbiddenException({ codigo: 'AMBITO_DOCUMENTO_INSUFICIENTE' });
    await this.hojas.elemento(
      (t.parametros as { elementoId: string }).elementoId,
      u.administrador || u.aulas.has('*') ? undefined : [...u.aulas],
    );
    return t;
  }
  async consultar(id: string, u: UsuarioCosmos) {
    const t = await this.propio(id, u);
    return {
      id: t.id,
      estado: t.estado,
      progreso: t.progreso,
      errorCodigo: t.errorCodigo,
      correlationId: t.correlationId,
      creadoEn: t.creadoEn,
      generadoEn: t.generacionDocumento!.generadoEn,
      resultadoArchivoId:
        t.estado === 'COMPLETADO' ? t.resultadoArchivoId : null,
      metadatos: {
        elementoId: (t.parametros as { elementoId: string }).elementoId,
        plantilla: (
          t.generacionDocumento!.instantanea as Record<string, Prisma.JsonValue>
        ).plantilla,
        actorId: t.autorId,
        loteId: (t.parametros as { loteId?: string }).loteId ?? null,
      },
    };
  }
  async descargar(id: string, u: UsuarioCosmos) {
    const t = await this.propio(id, u);
    if (t.estado !== 'COMPLETADO' || !t.resultadoArchivoId)
      throw new ConflictException({ codigo: 'RESULTADO_NO_DISPONIBLE' });
    return this.storage.leerBinarioDocumental(t.resultadoArchivoId);
  }
  private async procesar(t: Trabajo, c: ContextoTrabajo) {
    if (c.usuario) await this.propio(t.id, c.usuario);
    const actual = await this.jobs.conLease(t, (tx) =>
      tx.trabajo.findUniqueOrThrow({
        where: { id: t.id },
        include: { generacionDocumento: true },
      }),
    );
    if (actual.resultadoArchivoId)
      return { resultadoArchivoId: actual.resultadoArchivoId };
    const captura = actual.generacionDocumento!
      .instantanea as unknown as CapturaHojaVida & {
      plantilla: Awaited<ReturnType<GeneracionesHojaVidaService['plantilla']>>;
    };
    if (
      JSON.stringify(captura.plantilla) !==
      JSON.stringify(await this.plantilla())
    )
      throw new Error('PLANTILLA_HOJA_VIDA_CAMBIO');
    const contenido = Buffer.from(
      await ejecutarWorker<Uint8Array>(
        join(__dirname, 'renderizador-hoja-vida.worker.js'),
        captura,
        c.signal,
      ),
    );
    return guardarArchivoAsociado(
      this.storage,
      {
        tipo: 'DOCUMENTO',
        autorId: t.autorId,
        nombreOriginal: `BORRADOR-HOJA-VIDA-${t.id}.pdf`,
        contenido,
      },
      async (archivo) => {
        await this.jobs.conLease(t, async (tx) => {
          await tx.trabajo.update({
            where: { id: t.id },
            data: { resultadoArchivoId: archivo.id },
          });
          await tx.generacionDocumento.update({
            where: { trabajoId: t.id },
            data: { generadoEn: new Date() },
          });
          await this.audit.registrar(
            {
              actorId: t.autorId,
              accion: 'EXPORT',
              entidad: 'GeneracionDocumento',
              entidadId: t.id,
              fuente: 'HOJA_VIDA',
              correlationId: t.correlationId,
              valoresDespues: {
                archivoId: archivo.id,
                elementoId: (t.parametros as { elementoId: string }).elementoId,
                plantilla: captura.plantilla,
              },
            },
            tx,
          );
        });
        return { resultadoArchivoId: archivo.id };
      },
    );
  }
}
