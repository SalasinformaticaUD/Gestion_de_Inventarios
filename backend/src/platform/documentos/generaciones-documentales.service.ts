import { guardarArchivoAsociado } from '../storage/guardar-archivo-asociado';
import { correlationContext } from '../correlation.middleware';
import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { Prisma, type GeneracionDocumento, type Trabajo } from '@prisma/client';
import { createHash, randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import JSZip from 'jszip';
import { PrismaService } from '../../prisma/prisma.service';
import type { UsuarioCosmos } from '../auth/auth.contract';
import { JobsService } from '../jobs/jobs.service';
import { JobsWorker, type ContextoTrabajo } from '../jobs/jobs.worker';
import { StorageService } from '../storage/storage.service';
import { AuditService } from '../audit/audit.service';
import { ModelosDocumentalesService } from './modelos-documentales.service';
import { RenderizadorOfficeService } from './renderizador-office.service';

const json = (valor: unknown) => JSON.parse(JSON.stringify(valor)) as Prisma.InputJsonObject;
const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
@Injectable()
export class GeneracionesDocumentalesService implements OnModuleInit {

  constructor(private readonly prisma: PrismaService, private readonly jobs: JobsService, private readonly worker: JobsWorker,
    private readonly storage: StorageService, private readonly audit: AuditService, private readonly modelos: ModelosDocumentalesService,
    private readonly renderizador: RenderizadorOfficeService) {}
  onModuleInit() {
    this.worker.registrar('DOCUMENTO_GENERAR', (trabajo, contexto) => this.procesar(trabajo, contexto));
    this.worker.registrar('DOCUMENTOS_EMPAQUETAR', (trabajo, contexto) => this.empaquetar(trabajo, contexto));
  }
  async plantillas(usuario: UsuarioCosmos, tipo?: string) {
    const tipos = this.modelos.disponibles(usuario).filter(t => !tipo || tipo === t);
    const ahora = new Date();
    return this.prisma.plantillaDocumento.findMany({ where: { tipo: { in: tipos }, vigenteDesde: { lte: ahora }, OR: [{ vigenteHasta: null }, { vigenteHasta: { gt: ahora } }] },
      select: { id: true, tipo: true, version: true, formato: true, codigoInstitucional: true, vigenteDesde: true, vigenteHasta: true,
        aprobacionInstitucional: true, archivo: { select: { sha256: true } } }, orderBy: [{ tipo: 'asc' }, { vigenteDesde: 'desc' }] });
  }
  private solicitud(entrada: unknown): Record<string, unknown> {
    if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada)) throw new BadRequestException({ codigo: 'SOLICITUD_DOCUMENTO_INVALIDA' });
    return entrada as Record<string, unknown>;
  }
  private clave(valor: unknown): string {
    if (typeof valor !== 'string' || !valor.trim() || valor.length > 128) throw new BadRequestException({ codigo: 'CLAVE_IDEMPOTENCIA_INVALIDA' });
    return valor.trim();
  }
  async solicitar(entrada: unknown, usuario: UsuarioCosmos) {
    const cuerpo = this.solicitud(entrada);
    if (Object.keys(cuerpo).some(k => !['tipo','plantillaId','solicitud','claveIdempotencia'].includes(k)) || typeof cuerpo.tipo !== 'string' || typeof cuerpo.plantillaId !== 'string' || !uuid.test(cuerpo.plantillaId)) throw new BadRequestException({ codigo: 'SOLICITUD_DOCUMENTO_INVALIDA' });
    const modelo = this.modelos.obtener(cuerpo.tipo, usuario);
    const parametros = json({ tipo: cuerpo.tipo, plantillaId: cuerpo.plantillaId, solicitud: cuerpo.solicitud });
    if (Buffer.byteLength(JSON.stringify(parametros)) > 60_000) throw new BadRequestException({ codigo: 'SOLICITUD_DOCUMENTO_DEMASIADO_GRANDE' });
    // Encolar y asociar instantánea en una transacción: el worker nunca ve un trabajo sin captura.
    const claveIdempotencia = this.clave(cuerpo.claveIdempotencia);
    const hash = createHash('sha256').update(`DOCUMENTO_GENERAR\0${usuario.id}\0${claveIdempotencia}`).digest('hex');
    const previo = await this.prisma.trabajo.findUnique({ where: { claveIdempotencia: hash } });
    if (previo) {
      if (!isDeepStrictEqual(previo.parametros, parametros)) throw new ConflictException({ codigo: 'CLAVE_DOCUMENTO_CON_OTROS_PARAMETROS' });
      return this.consultar(previo.id, usuario);
    }
    const ahora = new Date();
    const plantilla = await this.prisma.plantillaDocumento.findFirst({ where: { id: cuerpo.plantillaId, tipo: cuerpo.tipo, vigenteDesde: { lte: ahora }, OR: [{ vigenteHasta: null }, { vigenteHasta: { gt: ahora } }] }, include: { archivo: { select: { sha256: true } } } });
    if (!plantilla) throw new NotFoundException({ codigo: 'PLANTILLA_VIGENTE_NO_ENCONTRADA' });
    const captura = await modelo.capturar(cuerpo.solicitud, usuario);
    if (captura.elementosIncluidos.length > 1000 || Buffer.byteLength(JSON.stringify(captura)) > 2 * 1024 * 1024) throw new BadRequestException({ codigo: 'INSTANTANEA_DOCUMENTAL_DEMASIADO_GRANDE' });
    const trabajo = await this.prisma.$transaction(async tx => {
      const existente = await tx.trabajo.upsert({ where: { claveIdempotencia: hash }, update: {}, create: {
        tipo: 'DOCUMENTO_GENERAR', parametros, autorId: usuario.id, claveIdempotencia: hash, correlationId: correlationContext.getStore()?.id ?? randomUUID(),
      } });
      if (!isDeepStrictEqual(existente.parametros, parametros)) throw new ConflictException({ codigo: 'CLAVE_DOCUMENTO_CON_OTROS_PARAMETROS' });
      const registro = await tx.generacionDocumento.findUnique({ where: { trabajoId: existente.id } });
      if (!registro) {
        const creada = await tx.generacionDocumento.create({ data: { trabajoId: existente.id, tipo: cuerpo.tipo as string, plantillaId: plantilla.id,
          instantanea: json({ datos: captura.datos, imagenes: captura.imagenes ?? {}, camposRequeridos: modelo.camposRequeridos, plantilla: { id: plantilla.id, version: plantilla.version, codigoInstitucional: plantilla.codigoInstitucional, formato: plantilla.formato, sha256: plantilla.archivo.sha256, aprobacionInstitucional: plantilla.aprobacionInstitucional } }), filtros: json(captura.filtros),
          elementosIncluidos: captura.elementosIncluidos, ambitos: json({ aulas: captura.aulas, global: captura.global }) } });
        await this.audit.registrar({ actorId: usuario.id, accion: 'EXPORT', entidad: 'GeneracionDocumento', entidadId: creada.id, fuente: 'DOCUMENTOS',
          valoresDespues: { trabajoId: existente.id, tipo: creada.tipo, plantillaId: plantilla.id, version: plantilla.version, cantidad: captura.elementosIncluidos.length } }, tx);
      }
      return existente;
    });
    return this.consultar(trabajo.id, usuario);
  }
  private autorizar(registro: GeneracionDocumento, usuario: UsuarioCosmos) {
    if (registro.tipo !== 'PAQUETE') this.modelos.obtener(registro.tipo, usuario);
    const ambitos = registro.ambitos as unknown as { aulas: string[]; global: boolean };
    if (!usuario.administrador && (ambitos.global || (!usuario.aulas.has('*') && ambitos.aulas.some(a => !usuario.aulas.has(a))))) throw new ForbiddenException({ codigo: 'AMBITO_DOCUMENTO_INSUFICIENTE' });
  }
  private async exigirUbicacionActual(registro: GeneracionDocumento, usuario: UsuarioCosmos) {
    if (registro.tipo !== 'HOJA_VIDA' || usuario.administrador || usuario.aulas.has('*')) return;
    const ids = registro.elementosIncluidos as string[];
    const elementos = await this.prisma.elemento.findMany({
      where: { id: { in: ids } }, select: { ubicacionActualId: true },
    });
    if (elementos.length !== ids.length || elementos.some(e => !e.ubicacionActualId || !usuario.aulas.has(e.ubicacionActualId))) {
      throw new ForbiddenException({ codigo: 'AMBITO_DOCUMENTO_INSUFICIENTE' });
    }
  }
  private async propio(id: string, usuario: UsuarioCosmos) {
    const trabajo = await this.prisma.trabajo.findFirst({ where: { id, autorId: usuario.id, tipo: { in: ['DOCUMENTO_GENERAR','DOCUMENTOS_EMPAQUETAR'] } }, include: { generacionDocumento: { include: { plantilla: { include: { archivo: { select: { sha256: true } } } } } } } });
    if (!trabajo?.generacionDocumento) throw new NotFoundException({ codigo: 'GENERACION_DOCUMENTO_NO_ENCONTRADA' });
    this.autorizar(trabajo.generacionDocumento, usuario);
    await this.exigirUbicacionActual(trabajo.generacionDocumento, usuario);
    if (trabajo.generacionDocumento.tipo === 'PAQUETE') {
      const ids = (trabajo.parametros as { generacionIds: string[] }).generacionIds;
      for (const generacionId of ids) await this.referencia(generacionId, usuario);
    }
    return trabajo;
  }
  async consultar(id: string, usuario: UsuarioCosmos) {
    const trabajo = await this.propio(id, usuario); const registro = trabajo.generacionDocumento!;
    return { id: trabajo.id, tipo: registro.tipo, estado: trabajo.estado, progreso: trabajo.progreso, errorCodigo: trabajo.errorCodigo,
      correlationId: trabajo.correlationId, creadoEn: trabajo.creadoEn, generadoEn: registro.generadoEn,
      resultadoArchivoId: trabajo.estado === 'COMPLETADO' ? trabajo.resultadoArchivoId : null,
      metadatos: { plantilla: registro.plantilla ? ((registro.instantanea as Record<string, Prisma.JsonValue>).plantilla ?? { id: registro.plantilla.id, version: registro.plantilla.version, codigoInstitucional: registro.plantilla.codigoInstitucional,
        formato: registro.plantilla.formato, sha256: registro.plantilla.archivo.sha256, aprobacionInstitucional: registro.plantilla.aprobacionInstitucional }) : null,
        filtros: registro.filtros, elementosIncluidos: registro.elementosIncluidos, usuarioId: usuario.id } };
  }
  async descargar(id: string, usuario: UsuarioCosmos) {
    const trabajo = await this.propio(id, usuario);
    if (trabajo.estado !== 'COMPLETADO' || !trabajo.resultadoArchivoId) throw new ConflictException({ codigo: 'RESULTADO_NO_DISPONIBLE' });
    const resultado = await this.storage.leerBinarioDocumental(trabajo.resultadoArchivoId);
    if (resultado.archivo.autorId !== usuario.id) throw new NotFoundException({ codigo: 'GENERACION_DOCUMENTO_NO_ENCONTRADA' });
    return resultado;
  }
  private async registro(trabajo: Trabajo) {
    const registro = await this.jobs.conLease(trabajo, tx => tx.generacionDocumento.findUnique({ where: { trabajoId: trabajo.id }, include: { plantilla: true } }));
    if (!registro) throw new Error('INSTANTANEA_DOCUMENTAL_AUSENTE');
    return registro;
  }
  private async publicar(trabajo: Trabajo, contexto: ContextoTrabajo, contenido: Buffer, nombre: string, tipo: 'DOCUMENTO' | 'PAQUETE') {
    if (contexto.signal.aborted) throw new Error('LEASE_TRABAJO_PERDIDO');
    return guardarArchivoAsociado(this.storage, { tipo, contenido, nombreOriginal: nombre, autorId: trabajo.autorId }, async archivo => {
      await this.jobs.conLease(trabajo, async tx => {
        const actual = await tx.trabajo.findUniqueOrThrow({ where: { id: trabajo.id } });
        if (actual.resultadoArchivoId) throw new ConflictException({ codigo: 'RESULTADO_DOCUMENTAL_YA_PUBLICADO' });
        await tx.trabajo.update({ where: { id: trabajo.id }, data: { resultadoArchivoId: archivo.id } });
        await tx.generacionDocumento.update({ where: { trabajoId: trabajo.id }, data: { generadoEn: new Date() } });
        await this.audit.registrar({ actorId: trabajo.autorId, accion: 'EXPORT', entidad: 'GeneracionDocumento', entidadId: trabajo.id, fuente: 'DOCUMENTOS',
          valoresDespues: { archivoId: archivo.id, sha256: archivo.sha256, tamanoBytes: archivo.tamanoBytes } }, tx);
      });
      return { resultadoArchivoId: archivo.id };
    });
  }
  private async procesar(trabajo: Trabajo, contexto: ContextoTrabajo) {
    if (contexto.usuario) await this.propio(trabajo.id, contexto.usuario);
    const actual = await this.jobs.conLease(trabajo, tx => tx.trabajo.findUniqueOrThrow({ where: { id: trabajo.id } }));
    if (actual.resultadoArchivoId) return { resultadoArchivoId: actual.resultadoArchivoId };
    const registro = await this.registro(trabajo);
    if (!registro.plantilla) throw new Error('PLANTILLA_DOCUMENTAL_AUSENTE');
    const { contenido } = await this.storage.leerBinarioDocumental(registro.plantilla.archivoId);
    const captura = registro.instantanea as unknown as { datos: Record<string, unknown>; imagenes: Record<string, string>; camposRequeridos: string[]; plantilla?: { aprobacionInstitucional: boolean } };
    const imagenes: Record<string, Buffer> = {};
    for (const [campo, id] of Object.entries(captura.imagenes)) imagenes[campo] = (await this.storage.leerBinarioDocumental(id, true)).contenido;
    await contexto.progreso(20);
    const resultado = await this.renderizador.enSegundoPlano(contenido, registro.plantilla.formato as 'XLSX' | 'DOCX', captura.datos, imagenes, captura.camposRequeridos, contexto.signal);
    await contexto.progreso(80);
    return this.publicar(trabajo, contexto, resultado, `${captura.plantilla?.aprobacionInstitucional ? '' : 'BORRADOR-'}${registro.tipo}-${registro.id}.${registro.plantilla.formato.toLowerCase()}`, 'DOCUMENTO');
  }
  private async referencia(id: string, usuario: UsuarioCosmos) {
    const trabajo = await this.prisma.trabajo.findFirst({ where: { id, autorId: usuario.id, tipo: { in: ['LAI_GENERAR', 'DOCUMENTO_GENERAR'] } }, include: { generacionDocumento: { include: { plantilla: true } }, generacionLai: true } });
    if (!trabajo) throw new NotFoundException({ codigo: 'DOCUMENTO_PAQUETE_NO_ENCONTRADO' });
    if (trabajo.estado !== 'COMPLETADO' || !trabajo.resultadoArchivoId) throw new ConflictException({ codigo: 'PAQUETE_REQUIERE_DOCUMENTOS_COMPLETADOS' });
    if (trabajo.tipo === 'LAI_GENERAR') {
      const parametros = trabajo.parametros as unknown as { solicitud: { aulaId: string } };
      if (!usuario.administrador && (!usuario.permisos.has('DOCUMENTO_LAI_GENERAR') || (!usuario.aulas.has('*') && !usuario.aulas.has(parametros.solicitud.aulaId)))) throw new ForbiddenException({ codigo: 'AMBITO_DOCUMENTO_INSUFICIENTE' });
      const instantanea = trabajo.generacionLai?.instantanea as unknown as { elementosIncluidos?: { id: string }[] } | undefined;
      return { archivoId: trabajo.resultadoArchivoId, nombre: `BORRADOR-LAI-${id}.xlsx`, aulas: [parametros.solicitud.aulaId], global: false,
        elementosIncluidos: instantanea?.elementosIncluidos?.map(e => e.id) ?? [] };
    }
    const registro = trabajo.generacionDocumento;
    if (!registro?.plantilla) throw new NotFoundException({ codigo: 'GENERACION_DOCUMENTO_NO_ENCONTRADA' });
    this.autorizar(registro, usuario);
    await this.exigirUbicacionActual(registro, usuario);
    const ambitos = registro.ambitos as unknown as { aulas: string[]; global: boolean };
    const aprobada = ((registro.instantanea as Record<string, Prisma.JsonValue>).plantilla as Record<string, Prisma.JsonValue> | undefined)?.aprobacionInstitucional === true;
    return { archivoId: trabajo.resultadoArchivoId, nombre: `${aprobada ? '' : 'BORRADOR-'}${registro.tipo}-${id}.${registro.plantilla.formato.toLowerCase()}`, ...ambitos,
      elementosIncluidos: registro.elementosIncluidos as string[] };
  }
  async solicitarPaquete(entrada: unknown, usuario: UsuarioCosmos) {
    const cuerpo = this.solicitud(entrada);
    if (Object.keys(cuerpo).some(k => !['generacionIds','claveIdempotencia'].includes(k)) || !Array.isArray(cuerpo.generacionIds) || !cuerpo.generacionIds.length || cuerpo.generacionIds.length > 100 || cuerpo.generacionIds.some(id => typeof id !== 'string' || !uuid.test(id)) || new Set(cuerpo.generacionIds).size !== cuerpo.generacionIds.length) throw new BadRequestException({ codigo: 'PAQUETE_DOCUMENTAL_INVALIDO' });
    const ids = [...cuerpo.generacionIds].sort((a, b) => String(a).localeCompare(String(b))) as string[];
    const archivos: { id: string; trabajoId: string; nombre: string; sha256: string }[] = [];
    const elementos = new Set<string>(); let tamanoTotal = 0;
    const aulas = new Set<string>(); let global = false;
    for (const id of ids) {
      const documento = await this.referencia(id, usuario);
      const archivo = await this.prisma.archivoAlmacenado.findUniqueOrThrow({ where: { id: documento.archivoId }, select: { sha256: true, tamanoBytes: true, autorId: true } });
      if (archivo.autorId !== usuario.id) throw new NotFoundException({ codigo: 'DOCUMENTO_PAQUETE_NO_ENCONTRADO' });
      tamanoTotal += archivo.tamanoBytes;
      if (tamanoTotal > 50 * 1024 * 1024) throw new BadRequestException({ codigo: 'PAQUETE_DOCUMENTAL_DEMASIADO_GRANDE' });
      documento.elementosIncluidos.forEach(id => elementos.add(id));
      archivos.push({ id: documento.archivoId, trabajoId: id, nombre: documento.nombre, sha256: archivo.sha256 });
      documento.aulas.forEach(a => aulas.add(a)); global ||= documento.global;    }
    const parametros = { generacionIds: ids };
    const clave = this.clave(cuerpo.claveIdempotencia);
    const hash = createHash('sha256').update(`DOCUMENTOS_EMPAQUETAR\0${usuario.id}\0${clave}`).digest('hex');
    const trabajo = await this.prisma.$transaction(async tx => {
      const t = await tx.trabajo.upsert({ where: { claveIdempotencia: hash }, update: {}, create: { tipo: 'DOCUMENTOS_EMPAQUETAR', autorId: usuario.id, parametros, claveIdempotencia: hash, correlationId: randomUUID() } });
      if (!isDeepStrictEqual(t.parametros, parametros)) throw new ConflictException({ codigo: 'CLAVE_PAQUETE_CON_OTROS_PARAMETROS' });
      await tx.generacionDocumento.upsert({ where: { trabajoId: t.id }, update: {}, create: { trabajoId: t.id, tipo: 'PAQUETE', instantanea: json({ archivos }), filtros: parametros, elementosIncluidos: [...elementos], ambitos: { aulas: [...aulas], global } } });
      return t;
    });
    return this.consultar(trabajo.id, usuario);
  }
  private async empaquetar(trabajo: Trabajo, contexto: ContextoTrabajo) {
    if (contexto.usuario) await this.propio(trabajo.id, contexto.usuario);
    const actual = await this.jobs.conLease(trabajo, tx => tx.trabajo.findUniqueOrThrow({ where: { id: trabajo.id } }));
    if (actual.resultadoArchivoId) return { resultadoArchivoId: actual.resultadoArchivoId };
    const registro = await this.registro(trabajo);
    const archivos = (registro.instantanea as unknown as { archivos: { id: string; trabajoId: string; nombre: string; sha256: string }[] }).archivos;
    const zip = new JSZip(); let total = 0;
    for (const [indice, archivo] of archivos.entries()) {
      if (contexto.signal.aborted) throw new Error('LEASE_TRABAJO_PERDIDO');
      const original = await this.storage.leerBinarioDocumental(archivo.id);
      if (archivo.sha256 !== original.archivo.sha256) throw new Error('HUELLA_DOCUMENTO_PAQUETE_DISTINTA');
      total += original.contenido.length;
      if (total > 50 * 1024 * 1024) throw new BadRequestException({ codigo: 'PAQUETE_DOCUMENTAL_DEMASIADO_GRANDE' });
      zip.file(archivo.nombre, original.contenido, { date: trabajo.creadoEn });
      await contexto.progreso(Math.floor((indice + 1) * 80 / archivos.length));
    }
    zip.file('manifiesto.json', JSON.stringify({ trabajoId: trabajo.id, generadoPor: trabajo.autorId, archivos }, null, 2), { date: trabajo.creadoEn });
    const contenido = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
    return this.publicar(trabajo, contexto, contenido, `documentos-${registro.id}.zip`, 'PAQUETE');
  }
}





