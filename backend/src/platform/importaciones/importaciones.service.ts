import { BadRequestException, HttpException, ConflictException, Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { Prisma, Trabajo } from '@prisma/client';
import { createHash, randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { JobsService } from '../jobs/jobs.service';
import { JobsWorker, type ContextoTrabajo } from '../jobs/jobs.worker';
import { StorageService } from '../storage/storage.service';
import { AdaptadoresImportacionService } from './adaptadores-importacion.service';
import { LectorXlsxService } from './lector-xlsx.service';
import type { CrearImportacionDto } from './importaciones.dto';
import type { ContextoImportacion, ValidacionFila } from './importaciones.contract';

@Injectable()
export class ImportacionesService implements OnModuleInit {
  private readonly logger = new Logger(ImportacionesService.name);
  constructor(private readonly prisma: PrismaService, private readonly storage: StorageService,
    private readonly jobs: JobsService, private readonly worker: JobsWorker, private readonly audit: AuditService,
    private readonly adaptadores: AdaptadoresImportacionService, private readonly lector: LectorXlsxService) {}

  onModuleInit(): void {
    this.worker.registrar('IMPORTACION_DECIDIR_LOTE', (trabajo, contexto) => this.decidirTrabajo(trabajo, contexto));
    this.worker.registrar('IMPORTACION_PROCESAR', (trabajo, contexto) => this.procesarTrabajo(trabajo, contexto));
    this.worker.registrar('IMPORTACION_CONSOLIDAR', (trabajo, contexto) => this.consolidarTrabajo(trabajo, contexto));
  }

  async crear(entrada: CrearImportacionDto, actorId: string) {
    const archivo = await this.prisma.archivoAlmacenado.findFirst({ where: { id: entrada.archivoId, autorId: actorId, tipo: 'IMPORTACION' } });
    if (!archivo) throw new NotFoundException({ codigo: 'ARCHIVO_IMPORTACION_NO_ENCONTRADO' });
    if (archivo.extension !== '.xlsx') throw new BadRequestException({ codigo: 'IMPORTACION_REQUIERE_XLSX' });
    const opciones = JSON.stringify(entrada.opciones ?? {});
    if (Buffer.byteLength(opciones) > 16_384) throw new BadRequestException({ codigo: 'OPCIONES_DEMASIADO_GRANDES' });
    this.validarOpciones(entrada.opciones ?? {});
    await this.adaptadores.obtener(entrada.fuente)?.validarOpciones?.(JSON.parse(opciones) as Prisma.JsonValue);
    const anteriores = await this.prisma.importacion.findMany({ where: { autorId: actorId, fuente: entrada.fuente, archivo: { sha256: archivo.sha256 } }, select: { id: true, creadoEn: true }, take: 10 });
    const importacion = await this.prisma.$transaction(async (tx) => {
      const id = randomUUID();
      const creada = await tx.importacion.upsert({ where: { archivoId_fuente_autorId: { archivoId: archivo.id, fuente: entrada.fuente, autorId: actorId } }, update: {},
        create: { id, archivoId: archivo.id, fuente: entrada.fuente, autorId: actorId, opciones: JSON.parse(opciones) as Prisma.InputJsonObject } });
      if (!isDeepStrictEqual(creada.opciones, JSON.parse(opciones))) throw new ConflictException({ codigo: 'IMPORTACION_EXISTENTE_CON_OTRAS_OPCIONES' });
      if (creada.id === id) await this.audit.registrar({ actorId, accion: 'IMPORT', entidad: 'Importacion', entidadId: creada.id, fuente: 'importaciones', valoresDespues: { archivoId: archivo.id, sha256: archivo.sha256, fuente: entrada.fuente } }, tx);
      return creada;
    });
    return { ...importacion, advertenciaReimportacion: anteriores.length > 0, anteriores };
  }

  async propia(id: string, actorId: string) {
    const importacion = await this.prisma.importacion.findFirst({ where: { id, autorId: actorId } });
    if (!importacion) throw new NotFoundException({ codigo: 'IMPORTACION_NO_ENCONTRADA' });
    return importacion;
  }

  async procesar(id: string, actorId: string) {
    const importacion = await this.propia(id, actorId);
    if (importacion.estado === 'PREPROCESADA') throw new ConflictException({ codigo: 'IMPORTACION_YA_PROCESADA' });
    // La misma clave recupera el mismo trabajo; un reintento no duplica staging.
    const trabajo = await this.jobs.encolar({ tipo: 'IMPORTACION_PROCESAR', autorId: actorId, claveIdempotencia: id, parametros: { importacionId: id } });
    return this.resumenTrabajo(trabajo);
  }

  async decidir(id: string, registroId: string, actorId: string, decision: 'CONFIRMAR' | 'OMITIR', transaccion?: Prisma.TransactionClient) {
    const importacion = await this.propia(id, actorId);
    if (importacion.estado !== 'PREPROCESADA') throw new ConflictException({ codigo: 'IMPORTACION_NO_PREPROCESADA' });
    const ejecutar = async (tx: Prisma.TransactionClient) => {
      await tx.$queryRaw`SELECT "id" FROM "Importacion" WHERE "id" = ${id}::uuid FOR UPDATE`;
      const vigente = await tx.importacion.findUniqueOrThrow({ where: { id } });
      if (vigente.estado !== 'PREPROCESADA') throw new ConflictException({ codigo: 'IMPORTACION_NO_PREPROCESADA' });
      await tx.$queryRaw`SELECT "id" FROM "RegistroImportacion" WHERE "id" = ${registroId}::uuid AND "importacionId" = ${id}::uuid FOR UPDATE`;
      const registro = await tx.registroImportacion.findFirst({ where: { id: registroId, importacionId: id } });
      if (!registro) throw new NotFoundException({ codigo: 'REGISTRO_NO_ENCONTRADO' });
      if (registro.consolidadoEn) throw new ConflictException({ codigo: 'REGISTRO_YA_CONSOLIDADO' });
      if (decision === 'CONFIRMAR' && registro.clasificacion !== 'LISTA') throw new ConflictException({ codigo: 'REGISTRO_NO_LISTO', clasificacion: registro.clasificacion });
      const actualizado = await tx.registroImportacion.update({ where: { id: registroId }, data: { decision, decididoPor: actorId, decididoEn: new Date() } });
      await this.audit.registrar({ actorId, accion: 'UPDATE', entidad: 'RegistroImportacion', entidadId: registroId, fuente: 'importaciones', valoresAntes: { decision: registro.decision }, valoresDespues: { decision } }, tx);
      return actualizado;
    };
    return transaccion ? ejecutar(transaccion) : this.prisma.$transaction(ejecutar);
  }

  async solicitarDecisiones(id: string, actorId: string, registros: string[], decision: 'CONFIRMAR' | 'OMITIR') {
    await this.propia(id, actorId);
    const ids = [...new Set(registros)];
    const clave = createHash('sha256').update(JSON.stringify({ ids, decision })).digest('hex');
    return this.resumenTrabajo(await this.jobs.encolar({ tipo: 'IMPORTACION_DECIDIR_LOTE', autorId: actorId, claveIdempotencia: `${id}:${clave}`, parametros: { importacionId: id, ids, decision } }));
  }
  private async decidirTrabajo(trabajo: Trabajo, contexto: ContextoTrabajo) {
    const { importacionId, ids, decision } = trabajo.parametros as { importacionId: string; ids: string[]; decision: 'CONFIRMAR' | 'OMITIR' };
    const anterior = await this.jobs.conLease(trabajo, tx => tx.trabajo.findUniqueOrThrow({ where: { id: trabajo.id } }));
    const resultados = ((anterior.resultado as unknown as { resultados: { registroId: string; aplicada: boolean; errorCodigo?: string }[] } | null)?.resultados ?? []);
    for (const registroId of ids.slice(resultados.length)) {
      if (contexto.signal.aborted) throw new Error('LEASE_TRABAJO_PERDIDO');
      try {
        await this.jobs.conLease(trabajo, async tx => {
          await this.decidir(importacionId, registroId, trabajo.autorId, decision, tx);
          await tx.trabajo.update({ where: { id: trabajo.id }, data: { resultado: { resultados: [...resultados, { registroId, aplicada: true }] } } });
        });
        resultados.push({ registroId, aplicada: true });
      } catch (error: unknown) {
        if (!(error instanceof HttpException) || error.getStatus() >= 500) throw error;
        const respuesta = error.getResponse() as { codigo?: string; code?: string };
        const resultado = { registroId, aplicada: false, errorCodigo: respuesta.codigo ?? respuesta.code ?? 'DECISION_RECHAZADA' };
        await this.jobs.conLease(trabajo, tx => tx.trabajo.update({ where: { id: trabajo.id }, data: { resultado: { resultados: [...resultados, resultado] } } }));
        resultados.push(resultado);
      }
      await contexto.progreso(Math.floor(100 * resultados.length / ids.length));
    }
  }

  async consolidar(id: string, actorId: string, registros: string[], claveIdempotencia: string) {
    const importacion = await this.propia(id, actorId);
    if (importacion.estado !== 'PREPROCESADA') throw new ConflictException({ codigo: 'IMPORTACION_NO_PREPROCESADA' });
    const adaptador = this.adaptadores.obtener(importacion.fuente);
    if (!adaptador || adaptador.version !== importacion.versionAdaptador) throw new ConflictException({ codigo: 'ADAPTADOR_NO_DISPONIBLE_O_VERSION_DISTINTA' });
    const ids = [...new Set(registros)];
    const validos = await this.prisma.registroImportacion.count({ where: { id: { in: ids }, importacionId: id, clasificacion: 'LISTA', decision: 'CONFIRMAR' } });
    if (validos !== ids.length) throw new ConflictException({ codigo: 'REGISTROS_NO_CONFIRMADOS' });
    const trabajo = await this.jobs.encolar({ tipo: 'IMPORTACION_CONSOLIDAR', autorId: actorId, claveIdempotencia: `${id}:${claveIdempotencia}:${ids.slice().sort().join(',')}`, parametros: { importacionId: id, registros: ids } });
    return this.resumenTrabajo(trabajo);
  }

  private resumenTrabajo(trabajo: Trabajo) {
    return { id: trabajo.id, estado: trabajo.estado, progreso: trabajo.progreso, errorCodigo: trabajo.errorCodigo, correlationId: trabajo.correlationId };
  }

  /** Bloquea el lote hasta que el módulo publique su borrador en la misma transacción. */
  async loteParaPublicar(id: string, actorId: string, tx: Prisma.TransactionClient) {
    await tx.$queryRaw`SELECT "id" FROM "Importacion" WHERE "id" = ${id}::uuid FOR UPDATE`;
    const importacion = await tx.importacion.findFirst({ where: { id, autorId: actorId } });
    if (!importacion) throw new NotFoundException({ codigo: 'IMPORTACION_NO_ENCONTRADA' });
    if (importacion.estado !== 'PREPROCESADA') throw new ConflictException({ codigo: 'IMPORTACION_NO_PREPROCESADA' });
    const pendientes = await tx.registroImportacion.count({ where: { importacionId: id, OR: [
      { decision: 'PENDIENTE' }, { decision: 'CONFIRMAR', consolidadoEn: null }, { decision: 'CONFIRMAR', errorCodigo: { not: null } },
    ] } });
    if (pendientes) throw new ConflictException({ codigo: 'IMPORTACION_CON_FILAS_PENDIENTES', pendientes });
    const registros = await tx.registroImportacion.findMany({ where: { importacionId: id, decision: 'CONFIRMAR', consolidadoEn: { not: null } }, orderBy: [{ hoja: 'asc' }, { fila: 'asc' }] });
    if (!registros.length) throw new ConflictException({ codigo: 'IMPORTACION_SIN_FILAS_CONFIRMADAS' });
    return { importacion, registros };
  }

  async marcarPublicada(id: string, tx: Prisma.TransactionClient): Promise<void> {
    await tx.importacion.update({ where: { id }, data: { estado: 'PUBLICADA' } });
  }

  private validarOpciones(valor: unknown, profundidad = 0): void {
    if (profundidad > 8) throw new BadRequestException({ codigo: 'OPCIONES_DEMASIADO_PROFUNDAS' });
    if (valor && typeof valor === 'object') {
      for (const [campo, contenido] of Object.entries(valor)) {
        if (/token|secret|password|authorization|cookie|contrase[nñ]a|clavePrivada/i.test(campo)) throw new BadRequestException({ codigo: 'OPCIONES_CON_SECRETOS' });
        this.validarOpciones(contenido, profundidad + 1);
      }
    }
  }

  private contexto(importacion: { id: string; archivoId: string; autorId: string; opciones: Prisma.JsonValue }): ContextoImportacion {
    return { importacionId: importacion.id, archivoId: importacion.archivoId, actorId: importacion.autorId, opciones: importacion.opciones };
  }

  private async procesarTrabajo(trabajo: Trabajo, contexto: ContextoTrabajo): Promise<void> {
    const inicio = Date.now();
    const id = (trabajo.parametros as { importacionId: string }).importacionId;
    const importacion = await this.propia(id, trabajo.autorId);
    if (importacion.estado === 'PREPROCESADA') return;
    const { contenido } = await this.storage.leerOriginalImportacion(importacion.archivoId, trabajo.autorId);
    const filas = await this.lector.extraer(contenido, contexto.signal);
    const adaptador = this.adaptadores.obtener(importacion.fuente);
    const version = adaptador?.version ?? 'SIN_ADAPTADOR';
    if (importacion.versionAdaptador && importacion.versionAdaptador !== version) throw new ConflictException({ codigo: 'VERSION_ADAPTADOR_DISTINTA' });
    await this.jobs.conLease(trabajo, async (tx) => {
      await tx.importacion.update({ where: { id }, data: { estado: 'PROCESANDO', trabajoId: trabajo.id, versionAdaptador: version } });
    });
    const preparadas = await adaptador?.preparar?.(filas, this.contexto(importacion));
    for (let desde = 0; desde < filas.length; desde += 100) {
      if (contexto.signal.aborted) throw new Error('Lease perdido');
      const lote: Prisma.RegistroImportacionCreateManyInput[] = [];
      const fuente = filas.slice(desde, desde + 100);
      const existentes = await this.prisma.registroImportacion.findMany({ where: { importacionId: id, OR: fuente.map(({ hoja, fila }) => ({ hoja, fila })) }, select: { hoja: true, fila: true } });
      const clavesExistentes = new Set(existentes.map(({ hoja, fila }) => JSON.stringify([hoja, fila])));
      for (const fila of fuente) {
        if (clavesExistentes.has(JSON.stringify([fila.hoja, fila.fila]))) continue;
        let validacion: ValidacionFila;
        try {
          validacion = preparadas?.get(JSON.stringify([fila.hoja, fila.fila])) ?? (adaptador ? await adaptador.validar(fila, this.contexto(importacion)) : {
            clasificacion: 'NO_RECONOCIDA', motivos: ['ADAPTADOR_FUNCIONAL_PENDIENTE'], valoresNormalizados: {},
          });
          if (!['LISTA', 'INCOMPLETA', 'DUPLICADA', 'EN_CONFLICTO', 'NO_RECONOCIDA'].includes(validacion.clasificacion) ||
            !Array.isArray(validacion.motivos) || validacion.motivos.some((motivo) => typeof motivo !== 'string')) throw new Error('Validación inválida');
        } catch { validacion = { clasificacion: 'EN_CONFLICTO', motivos: ['VALIDACION_FILA_FALLIDA'], valoresNormalizados: {} }; }
        lote.push({ importacionId: id, hoja: fila.hoja, fila: fila.fila, valoresOriginales: fila.valores,
          valoresNormalizados: validacion.valoresNormalizados, clasificacion: validacion.clasificacion, motivos: validacion.motivos });
      }
      await this.jobs.conLease(trabajo, async (tx) => { await tx.registroImportacion.createMany({ data: lote, skipDuplicates: true }); });
      await contexto.progreso(Math.min(99, Math.floor(Math.min(desde + 100, filas.length) * 100 / filas.length)));
    }
    await this.jobs.conLease(trabajo, async (tx) => {
      const grupos = await tx.registroImportacion.groupBy({ by: ['clasificacion'], where: { importacionId: id }, _count: true });
      const clasificaciones = Object.fromEntries(grupos.map((grupo) => [grupo.clasificacion, grupo._count]));
      await tx.importacion.update({ where: { id }, data: { estado: 'PREPROCESADA', trabajoId: trabajo.id,
        resumen: { total: filas.length, clasificaciones, duracionMs: Date.now() - inicio } } });
    });
    this.logger.log(JSON.stringify({ event: 'importacion_preprocesada', importacionId: id, jobId: trabajo.id, correlationId: trabajo.correlationId, filas: filas.length, duracionMs: Date.now() - inicio }));
  }

  private async consolidarTrabajo(trabajo: Trabajo, contexto: ContextoTrabajo): Promise<void> {
    const { importacionId, registros } = trabajo.parametros as { importacionId: string; registros: string[] };
    const importacion = await this.propia(importacionId, trabajo.autorId);
    const adaptador = this.adaptadores.obtener(importacion.fuente);
    if (!adaptador || adaptador.version !== importacion.versionAdaptador) throw new Error('Adaptador no disponible');
    for (let indice = 0; indice < registros.length; indice++) {
      if (contexto.signal.aborted) throw new Error('Lease perdido');
      const id = registros[indice];
      try {
        await this.jobs.conLease(trabajo, async (tx) => {
          await tx.$queryRaw`SELECT "id" FROM "Importacion" WHERE "id" = ${importacionId}::uuid FOR UPDATE`;
          const vigente = await tx.importacion.findUniqueOrThrow({ where: { id: importacionId } });
          if (vigente.estado !== 'PREPROCESADA') return;
          await tx.$queryRaw`SELECT "id" FROM "RegistroImportacion" WHERE "id" = ${id}::uuid FOR UPDATE`;
          const registro = await tx.registroImportacion.findFirst({ where: { id, importacionId } });
          if (!registro || registro.consolidadoEn) return;
          if (registro.decision !== 'CONFIRMAR' || registro.clasificacion !== 'LISTA') return;
          const resultado = await adaptador.consolidar(registro, this.contexto(importacion), tx);
          await tx.registroImportacion.update({ where: { id }, data: { consolidadoEn: new Date(), resultado, errorCodigo: null } });
          await this.audit.registrar({ actorId: trabajo.autorId, accion: 'CONSOLIDATE', entidad: 'RegistroImportacion', entidadId: id,
            fuente: 'importaciones', correlationId: trabajo.correlationId, valoresDespues: { importacionId, hoja: registro.hoja, fila: registro.fila, resultado } }, tx);
        });
      } catch {
        if (contexto.signal.aborted) throw new Error('Lease perdido');
        await this.jobs.conLease(trabajo, async (tx) => { await tx.registroImportacion.updateMany({ where: { id, importacionId, consolidadoEn: null }, data: { errorCodigo: 'CONSOLIDACION_FILA_FALLIDA' } }); });
      }
      await contexto.progreso(Math.floor((indice + 1) * 100 / registros.length));
    }
  }
}
