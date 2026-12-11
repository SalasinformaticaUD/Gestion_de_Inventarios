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
import { setTimeout as esperar } from 'node:timers/promises';
import { PrismaService } from '../../../prisma/prisma.service';
import { HojasVidaService } from './hojas-vida.service';
import { GeneracionesHojaVidaService } from './generaciones-hoja-vida.service';
import { DocumentosService } from '../../../platform/documentos/documentos.service';
import { JobsService } from '../../../platform/jobs/jobs.service';
import {
  JobsWorker,
  type ContextoTrabajo,
} from '../../../platform/jobs/jobs.worker';
import { StorageService } from '../../../platform/storage/storage.service';
import { AuditService } from '../../../platform/audit/audit.service';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';
const json = (v: unknown) =>
  JSON.parse(JSON.stringify(v)) as Prisma.InputJsonObject;
interface Seleccion {
  hijos: { id: string; elementoId: string; placa: string | null }[];
  excluidos: { elementoId: string; placa: string | null; motivos: string[] }[];
  plantilla: unknown;
  capturadaEn: string;
}
@Injectable()
export class LotesHojasVidaService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly hojas: HojasVidaService,
    private readonly individual: GeneracionesHojaVidaService,
    private readonly documentos: DocumentosService,
    private readonly jobs: JobsService,
    private readonly worker: JobsWorker,
    private readonly storage: StorageService,
    private readonly audit: AuditService,
  ) {}
  onModuleInit() {
    this.documentos.registrar({
      tipo: 'HOJA_VIDA_AULA',
      tipoTrabajo: 'HOJAS_VIDA_AULA_GENERAR',
      formato: 'PDF',
      permiso: 'DOCUMENTO_HOJA_VIDA_GENERAR',
      plantilla: () => this.individual.plantilla(),
      solicitar: (e, u) => this.solicitar(e, u),
      consultar: (id, u) => this.consultar(id, u),
      descargar: async (id, usuario) => {
        await this.propio(id, usuario);
        throw new ConflictException({
          codigo: 'LOTE_DESCARGAR_RESULTADOS_INDIVIDUALES',
        });
      },
    });
    this.worker.registrar('HOJAS_VIDA_AULA_GENERAR', (t, c) =>
      this.procesar(t, c),
    );
  }
  private autorizar(u: UsuarioCosmos, aulaId: string) {
    if (!u?.id) throw new ForbiddenException({ codigo: 'IDENTIDAD_REQUERIDA' });
    if (
      !u.administrador &&
      (!u.permisos.has('DOCUMENTO_HOJA_VIDA_GENERAR') ||
        (!u.aulas.has('*') && !u.aulas.has(aulaId)))
    )
      throw new ForbiddenException({ codigo: 'AMBITO_O_PERMISO_INSUFICIENTE' });
  }
  async solicitar(entrada: unknown, u: UsuarioCosmos) {
    const e = entrada as { aulaId?: unknown; claveIdempotencia?: unknown };
    if (
      !e ||
      typeof e !== 'object' ||
      Object.keys(e).some(
        (k) => !['aulaId', 'claveIdempotencia'].includes(k),
      ) ||
      typeof e.aulaId !== 'string' ||
      !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(e.aulaId) ||
      typeof e.claveIdempotencia !== 'string' ||
      !e.claveIdempotencia.trim() ||
      e.claveIdempotencia.length > 128
    )
      throw new BadRequestException({
        codigo: 'SOLICITUD_LOTE_HOJA_VIDA_INVALIDA',
      });
    const aulaId = e.aulaId;
    this.autorizar(u, aulaId);
    const hash = createHash('sha256')
      .update(`HOJAS_VIDA_AULA_GENERAR\0${u.id}\0${e.claveIdempotencia.trim()}`)
      .digest('hex');
    const previo = await this.prisma.trabajo.findUnique({
      where: { claveIdempotencia: hash },
    });
    if (previo) {
      if ((previo.parametros as { aulaId: string }).aulaId !== aulaId)
        throw new ConflictException({
          codigo: 'CLAVE_LOTE_CON_OTROS_PARAMETROS',
        });
      return this.consultar(previo.id, u);
    }
    const vistas = await this.hojas.capturarAulaDocumental(
      aulaId,
      u.administrador || u.aulas.has('*') ? undefined : [...u.aulas],
    );
    const plantilla = await this.individual.plantilla();
    const capturadaEn = new Date().toISOString();
    const loteId = randomUUID();
    const hijos: {
      id: string;
      elementoId: string;
      placa: string | null;
      captura: Prisma.InputJsonObject;
    }[] = [];
    const excluidos: Seleccion['excluidos'] = [];
    let bytes = 0;
    const fotos = new Map<string, string>();
    for (const v of vistas) {
      const motivos = [
        ...v.evaluacion.causas,
        ...(v.duplicada ? ['PLACA_DUPLICADA'] : []),
      ];
      if (motivos.length || !v.documento) {
        excluidos.push({ elementoId: v.elementoId, placa: v.placa, motivos });
        continue;
      }
      if (v.fotografiaArchivoId && !fotos.has(v.fotografiaArchivoId))
        fotos.set(
          v.fotografiaArchivoId,
          (
            await this.storage.leerBinarioDocumental(
              v.fotografiaArchivoId,
              true,
            )
          ).contenido.toString('base64'),
        );
      const captura = json({
        documento: v.documento,
        datosTecnicos: v.datosTecnicos,
        fotografiaBase64: v.fotografiaArchivoId
          ? fotos.get(v.fotografiaArchivoId)
          : '',
        capturadaEn,
        plantilla,
      });
      const tamano = Buffer.byteLength(JSON.stringify(captura));
      bytes += tamano;
      if (tamano > 16 * 1024 * 1024 || bytes > 32 * 1024 * 1024)
        throw new BadRequestException({
          codigo: 'CAPTURA_LOTE_DEMASIADO_GRANDE',
        });
      hijos.push({
        id: randomUUID(),
        elementoId: v.elementoId,
        placa: v.placa,
        captura,
      });
    }
    const seleccion: Seleccion = {
      hijos: hijos.map(({ id, elementoId, placa }) => ({
        id,
        elementoId,
        placa,
      })),
      excluidos,
      plantilla,
      capturadaEn,
    };
    const t = await this.prisma.$transaction(
      async (tx) => {
        const padre = await tx.trabajo.upsert({
          where: { claveIdempotencia: hash },
          update: {},
          create: {
            id: loteId,
            tipo: 'HOJAS_VIDA_AULA_GENERAR',
            autorId: u.id,
            parametros: { aulaId },
            claveIdempotencia: hash,
            correlationId: randomUUID(),
          },
        });
        if ((padre.parametros as { aulaId: string }).aulaId !== aulaId)
          throw new ConflictException({
            codigo: 'CLAVE_LOTE_CON_OTROS_PARAMETROS',
          });
        if (padre.id !== loteId) return padre;
        await tx.generacionDocumento.create({
          data: {
            trabajoId: loteId,
            tipo: 'HOJA_VIDA_AULA',
            instantanea: json(seleccion),
            filtros: { aulaId },
            elementosIncluidos: hijos.map((h) => h.elementoId),
            ambitos: { aulas: [aulaId], global: false },
          },
        });
        for (const h of hijos) {
          await tx.trabajo.create({
            data: {
              id: h.id,
              tipo: 'HOJA_VIDA_GENERAR',
              autorId: u.id,
              parametros: { elementoId: h.elementoId, loteId },
              claveIdempotencia: `${loteId}:${h.elementoId}`,
              correlationId: padre.correlationId,
            },
          });
          await tx.generacionDocumento.create({
            data: {
              trabajoId: h.id,
              tipo: 'HOJA_VIDA',
              instantanea: h.captura,
              filtros: { elementoId: h.elementoId, loteId },
              elementosIncluidos: [h.elementoId],
              ambitos: { aulas: [aulaId], global: false },
            },
          });
        }
        await this.audit.registrar(
          {
            actorId: u.id,
            accion: 'EXPORT',
            entidad: 'GeneracionDocumento',
            entidadId: loteId,
            fuente: 'HOJA_VIDA_AULA',
            valoresDespues: {
              aulaId,
              elegibles: hijos.length,
              excluidos: excluidos.length,
              plantilla,
            },
          },
          tx,
        );
        return padre;
      },
      { timeout: 30000 },
    );
    return this.consultar(t.id, u);
  }
  private async propio(id: string, u: UsuarioCosmos) {
    const t = await this.prisma.trabajo.findFirst({
      where: { id, autorId: u.id, tipo: 'HOJAS_VIDA_AULA_GENERAR' },
      include: { generacionDocumento: true },
    });
    if (!t?.generacionDocumento)
      throw new NotFoundException({ codigo: 'LOTE_HOJA_VIDA_NO_ENCONTRADO' });
    this.autorizar(u, (t.parametros as { aulaId: string }).aulaId);
    return t;
  }
  async consultar(id: string, u: UsuarioCosmos) {
    const t = await this.propio(id, u);
    const s = t.generacionDocumento!.instantanea as unknown as Seleccion;
    const hijos = await this.prisma.trabajo.findMany({
      where: { id: { in: s.hijos.map((h) => h.id) } },
    });
    const generados = hijos.filter(
      (h) => h.estado === 'COMPLETADO' && h.resultadoArchivoId,
    ).length;
    const fallidos = hijos.filter(
      (h) => h.estado === 'FALLIDO' || h.estado === 'CANCELADO',
    ).length;
    const terminado = generados + fallidos === s.hijos.length;
    return {
      id: t.id,
      estado: t.estado,
      estadoResultado: terminado
        ? fallidos
          ? 'INCOMPLETO'
          : 'COMPLETO'
        : 'EN_CURSO',
      progreso: s.hijos.length
        ? Math.floor(((generados + fallidos) * 100) / s.hijos.length)
        : 100,
      totales: {
        elegibles: s.hijos.length,
        excluidos: s.excluidos.length,
        generados,
        fallidos,
      },
      excluidos: s.excluidos,
      metadatos: {
        actorId: t.autorId,
        aulaId: (t.parametros as { aulaId: string }).aulaId,
        plantilla: s.plantilla,
        capturadaEn: s.capturadaEn,
      },
      resultados: s.hijos.map((h) => {
        const j = hijos.find((j) => j.id === h.id);
        return {
          ...h,
          estado: j?.estado ?? 'PENDIENTE',
          errorCodigo: j?.errorCodigo ?? null,
          descarga:
            j?.estado === 'COMPLETADO' && j.resultadoArchivoId
              ? `/api/v1/documentos/generaciones/${h.id}/descarga`
              : null,
        };
      }),
    };
  }
  private async procesar(t: Trabajo, c: ContextoTrabajo) {
    if (c.usuario) this.autorizar(c.usuario, (t.parametros as { aulaId: string }).aulaId);
    const r = await this.jobs.conLease(t, (tx) =>
      tx.generacionDocumento.findUniqueOrThrow({ where: { trabajoId: t.id } }),
    );
    const s = r.instantanea as unknown as Seleccion;
    while (true) {
      if (c.signal.aborted) throw new Error('LEASE_TRABAJO_PERDIDO');
      const hijos = await this.prisma.trabajo.findMany({
        where: { id: { in: s.hijos.map((h) => h.id) } },
      });
      if (hijos.length !== s.hijos.length || hijos.some(h => h.estado === 'COMPLETADO' && !h.resultadoArchivoId)) throw new ConflictException({ codigo: 'LOTE_RESULTADOS_INCONSISTENTES' });
      const generados = hijos.filter(
        (h) => h.estado === 'COMPLETADO' && h.resultadoArchivoId,
      ).length;
      const fallidos = hijos.filter(
        (h) => h.estado === 'FALLIDO' || h.estado === 'CANCELADO',
      ).length;
      const progreso = s.hijos.length
        ? Math.floor(((generados + fallidos) * 100) / s.hijos.length)
        : 100;
      await this.jobs.conLease(t, (tx) =>
        tx.trabajo.update({
          where: { id: t.id },
          data: {
            progreso,
            resultado: {
              elegibles: s.hijos.length,
              excluidos: s.excluidos.length,
              generados,
              fallidos,
            },
          },
        }),
      );
      if (generados + fallidos === s.hijos.length) {
        if (fallidos)
          throw new ConflictException({ codigo: 'LOTE_HOJA_VIDA_INCOMPLETO' });
        return;
      }
      await esperar(250);
    }
  }
}
