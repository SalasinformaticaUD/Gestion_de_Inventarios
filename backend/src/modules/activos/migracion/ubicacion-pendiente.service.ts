import { BadRequestException, ConflictException, ForbiddenException, Injectable, OnModuleInit, NotFoundException } from '@nestjs/common';
import { Prisma, RegistroImportacion } from '@prisma/client';
import { createHash } from 'node:crypto';
import { PrismaService } from '../../../prisma/prisma.service';
import { AuditService } from '../../../platform/audit/audit.service';
import { AlertasService } from '../../../platform/alertas/alertas.service';
import { AdaptadoresImportacionService } from '../../../platform/importaciones/adaptadores-importacion.service';
import type { AdaptadorImportacion, ContextoImportacion, FilaFuente, ValidacionFila } from '../../../platform/importaciones/importaciones.contract';
import { extraerMapeada, filaNoMapeada, hojasMapeadas, prepararMapeadas } from '../../../platform/importaciones/mapeo-xlsx';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';
import { bloquearElemento } from '../domain/bloquear-elemento';
import { normalizarPlaca } from '../domain/normalizar-placa';

const fuente = 'ELEMENTO_MIGRACION';
const claveAlerta = (id: string) => `migracion:ubicacion:${id}`;
const iniciales = { estadoAdministrativo: 'VIGENTE', estadoOperativo: 'NO_VERIFICADO', estadoObsolescencia: 'NO_DETERMINADA', estadoUbicacion: 'EN_UBICACION', estadoResponsabilidad: 'SIN_FUNCIONARIO' } as const;

/** Pendiente es ubicación null + origen de migración; no constituye un estado físico nuevo. */
@Injectable()
export class UbicacionPendienteService implements AdaptadorImportacion, OnModuleInit {
  readonly fuente = fuente; readonly version = '1';
  constructor(private readonly prisma: PrismaService, private readonly adaptadores: AdaptadoresImportacionService,
    private readonly alertas: AlertasService, private readonly audit: AuditService) {}
  onModuleInit() { this.adaptadores.registrar(this); }
  private hojas(opciones: Prisma.JsonValue) {
    if (!opciones || typeof opciones !== 'object' || Array.isArray(opciones) || opciones.ubicacionPendiente !== true ||
      Object.keys(opciones).some(k => !['hojas', 'ubicacionPendiente'].includes(k))) throw new BadRequestException({ codigo: 'MIGRACION_PENDIENTE_EXPLICITA_REQUERIDA' });
    return hojasMapeadas(opciones, ['nombre', 'placa'], ['nombre', 'placa']);
  }
  async validarOpciones(opciones: Prisma.JsonValue): Promise<void> { this.hojas(opciones); }
  private valores(fila: FilaFuente, contexto: ContextoImportacion) { return extraerMapeada(fila, this.hojas(contexto.opciones)); }
  async validar(fila: FilaFuente, contexto: ContextoImportacion): Promise<ValidacionFila> {
    let v: Record<string, string> | null;
    try { v = this.valores(fila, contexto); } catch { return { clasificacion: 'INCOMPLETA', motivos: ['MAPEO_O_CELDA_INVALIDA'], valoresNormalizados: {} }; }
    if (!v) return filaNoMapeada();
    const placaNormalizada = normalizarPlaca(v.placa);
    if (!v.nombre || v.nombre.length > 200 || !placaNormalizada || v.placa.length > 100) return { clasificacion: 'INCOMPLETA', motivos: ['NOMBRE_Y_PLACA_EXACTA_REQUERIDOS'], valoresNormalizados: {} };
    const existe = await this.prisma.elemento.findFirst({ where: { placaNormalizada }, select: { id: true } });
    return { clasificacion: existe ? 'EN_CONFLICTO' : 'LISTA', motivos: existe ? ['ELEMENTO_EXISTENTE_NO_SE_SOBRESCRIBE'] : ['UBICACION_PENDIENTE_MIGRACION'],
      valoresNormalizados: { nombre: v.nombre, placa: v.placa, placaNormalizada, ubicacionPendiente: true } };
  }
  preparar(filas: readonly FilaFuente[], contexto: ContextoImportacion) {
    return prepararMapeadas(filas, f => this.validar(f, contexto), v => typeof v.valoresNormalizados.placaNormalizada === 'string' ? v.valoresNormalizados.placaNormalizada : null);
  }
  async consolidar(registro: RegistroImportacion, contexto: ContextoImportacion, tx: Prisma.TransactionClient): Promise<Prisma.InputJsonObject> {
    if (registro.importacionId !== contexto.importacionId || registro.clasificacion !== 'LISTA' || registro.decision !== 'CONFIRMAR' || registro.decididoPor !== contexto.actorId) throw new ConflictException({ codigo: 'REGISTRO_NO_CONFIRMADO_POR_ACTOR' });
    if (registro.consolidadoEn) return registro.resultado as Prisma.InputJsonObject;
    const v = this.valores({ hoja: registro.hoja, fila: registro.fila, valores: registro.valoresOriginales as Prisma.InputJsonObject }, contexto);
    const placaNormalizada = normalizarPlaca(v?.placa);
    if (!v?.nombre || v.nombre.length > 200 || !placaNormalizada || v.placa.length > 100) throw new ConflictException({ codigo: 'FILA_MIGRACION_INVALIDA' });
    const archivo = await tx.archivoAlmacenado.findFirst({ where: { id: contexto.archivoId, autorId: contexto.actorId, tipo: 'IMPORTACION' }, select: { sha256: true } });
    if (!archivo) throw new ConflictException({ codigo: 'ORIGINAL_MIGRACION_NO_DISPONIBLE' });
    const origen = createHash('sha256').update(JSON.stringify([archivo.sha256, registro.hoja, registro.fila])).digest('hex');
    // Identidad estable por contenido y coordenada, incluso si el mismo archivo se sube otra vez.
    const id = `${origen.slice(0, 8)}-${origen.slice(8, 12)}-5${origen.slice(13, 16)}-a${origen.slice(17, 20)}-${origen.slice(20, 32)}`;
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${origen}, 0))::text`;
    const previo = await tx.elemento.findUnique({ where: { id }, select: { id: true, estadosHistoricos: { where: { fuente, fuenteId: origen }, take: 1 } } });
    const resultado = { elementoId: id, registroId: registro.id, archivoId: contexto.archivoId, sha256: archivo.sha256, hoja: registro.hoja, fila: registro.fila, versionAdaptador: this.version, origen, ubicacionPendienteAlIncorporar: true };
    if (previo) {
      if (!previo.estadosHistoricos.length) throw new ConflictException({ codigo: 'IDENTIDAD_MIGRACION_DISCORDANTE' });
      return resultado;
    }
    if (await tx.elemento.findFirst({ where: { placaNormalizada }, select: { id: true } })) throw new ConflictException({ codigo: 'PLACA_DUPLICADA' });
    await tx.elemento.create({ data: { id, nombre: v.nombre, placa: v.placa, placaNormalizada, ubicacionActualId: null, ...iniciales,
      estadosHistoricos: { create: { ...iniciales, fuente, fuenteId: origen, actorId: contexto.actorId } },
      observaciones: { create: { texto: 'Pendiente de ubicación durante migración; requiere confirmación documentada.', procesoOrigenId: registro.id, actorId: contexto.actorId } } } });
    await this.alertas.publicar({ clave: claveAlerta(id), tipo: 'UBICACION_PENDIENTE_MIGRACION', severidad: 'MEDIA', recursoTipo: 'Elemento', recursoId: id, ambito: 'GLOBAL', detalle: resultado }, tx);
    await this.audit.registrar({ actorId: contexto.actorId, accion: 'IMPORT', entidad: 'Elemento', entidadId: id, fuente, valoresDespues: resultado }, tx);
    return resultado;
  }
  private administrador(usuario?: UsuarioCosmos): asserts usuario is UsuarioCosmos {
    if (!usuario?.administrador) throw new ForbiddenException({ codigo: 'ADMINISTRACION_GLOBAL_REQUERIDA' });
  }
  async confirmar(registroId: string, entrada: unknown, usuario?: UsuarioCosmos) {
    this.administrador(usuario);
    const v = entrada as { ubicacionId?: string; justificacion?: string };
    if (!v || typeof v !== 'object' || Array.isArray(v) || Object.keys(v).some(k => !['ubicacionId', 'justificacion'].includes(k)) ||
      typeof v.ubicacionId !== 'string' || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v.ubicacionId) ||
      typeof v.justificacion !== 'string' || v.justificacion.trim().length < 10 || v.justificacion.length > 2000) throw new BadRequestException({ codigo: 'CONFIRMACION_UBICACION_INVALIDA' });
    const ubicacionId = v.ubicacionId.toLowerCase(); const justificacion = v.justificacion.trim();
    return this.prisma.$transaction(async tx => {
      const registro = await tx.registroImportacion.findUnique({ where: { id: registroId }, include: { importacion: true } });
      const r = registro?.resultado as { elementoId?: string; origen?: string } | null;
      if (!registro?.consolidadoEn || registro.importacion.fuente !== fuente || !r?.elementoId || !r.origen) throw new NotFoundException({ codigo: 'PENDIENTE_MIGRACION_NO_ENCONTRADO' });
      await bloquearElemento(tx, r.elementoId);
      const elemento = await tx.elemento.findUnique({ where: { id: r.elementoId } });
      if (!elemento) throw new NotFoundException({ codigo: 'ELEMENTO_NO_ENCONTRADO' });
      const asignacion = await tx.asignacionUbicacion.findFirst({ where: { elementoId: elemento.id, fuente: 'CONFIRMACION_UBICACION_MIGRACION', fuenteId: r.origen } });
      if (asignacion) {
        if (asignacion.ubicacionId !== ubicacionId) throw new ConflictException({ codigo: 'UBICACION_MIGRACION_YA_CONFIRMADA' });
        return asignacion;
      }
      if (elemento.ubicacionActualId || elemento.vigenteHasta || elemento.estadoAdministrativo !== 'VIGENTE' || elemento.estadoUbicacion !== 'EN_UBICACION' ||
        await tx.asignacionUbicacion.findFirst({ where: { elementoId: elemento.id }, select: { id: true } })) throw new ConflictException({ codigo: 'ELEMENTO_CAMBIO_DESDE_MIGRACION' });
      const ubicaciones = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "Ubicacion" WHERE "id" = ${ubicacionId}::uuid AND "vigenteHasta" IS NULL FOR KEY SHARE`;
      if (!ubicaciones.length) throw new NotFoundException({ codigo: 'UBICACION_NO_ENCONTRADA' });
      const fecha = new Date();
      const creada = await tx.asignacionUbicacion.create({ data: { elementoId: elemento.id, ubicacionId, fuente: 'CONFIRMACION_UBICACION_MIGRACION', fuenteId: r.origen, actorId: usuario.id, vigenteDesde: fecha } });
      await tx.elemento.update({ where: { id: elemento.id }, data: { ubicacionActualId: ubicacionId } });
      await tx.observacion.create({ data: { elementoId: elemento.id, texto: justificacion, procesoOrigenId: registroId, actorId: usuario.id } });
      await this.alertas.resolver(claveAlerta(elemento.id), usuario.id, tx);
      await this.audit.registrar({ actorId: usuario.id, accion: 'CONFIRM', entidad: 'Elemento', entidadId: elemento.id, fuente: 'CONFIRMACION_UBICACION_MIGRACION', valoresAntes: { ubicacionActualId: null }, valoresDespues: { ubicacionId, registroId, origen: r.origen, justificacion, fecha } }, tx);
      return creada;
    });
  }
}

