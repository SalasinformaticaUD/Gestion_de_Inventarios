import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { EstadoDetalleMovimiento, EstadoMovimientoInterno, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ACTIVOS_API, EstadoUbicacion } from '../activos/contracts/activos-api';
import type { ActivosApi } from '../activos/contracts/activos-api';
import { EventosModulosParalelosService } from './eventos-modulos-paralelos.service';
import { AutorizacionCosmosService } from '../../platform/auth/autorizacion-cosmos.service';
import type { UsuarioCosmos } from '../../platform/auth/auth.contract';

export interface CreateMovimientoInternoDto { destinoId: string; actorId: string; observacion?: string; elementos: ReadonlyArray<{ elementoId: string; origenId: string }>; }
export interface ConfirmarMovimientoDto { detalleId: string; actorId: string; recibido: boolean; observacion?: string; }
export interface ResolverNovedadMovimientoDto { actorId: string; decision?: string; ubicacionFinalId: string; observacion: string; }
export type CrearMovimiento = CreateMovimientoInternoDto;
export type ConfirmarMovimiento = ConfirmarMovimientoDto;
export type ResolverNovedad = ResolverNovedadMovimientoDto;

@Injectable()
export class MovimientosInternosService {
  constructor(private readonly prisma: PrismaService, @Inject(ACTIVOS_API) private readonly activos: ActivosApi, private readonly eventos: EventosModulosParalelosService, private readonly autorizacion: AutorizacionCosmosService) {}

  async crear(comando: CrearMovimiento, usuario?: UsuarioCosmos) {
    this.autorizacion.exigirActor(usuario, comando.actorId);
    this.autorizacion.exigirAulas(usuario, [...comando.elementos.map((item) => item.origenId), comando.destinoId]);
    const resultado = await this.prisma.$transaction(async (tx) => {
      const destino = await this.activos.ubicacionVigente(comando.destinoId, tx);
      if (!destino) throw new NotFoundException({ codigo: 'UBICACION_DESTINO_NO_ENCONTRADA' });
      const ids = comando.elementos.map((item) => item.elementoId);
      if (new Set(ids).size !== ids.length) throw new BadRequestException({ codigo: 'ELEMENTOS_DUPLICADOS' });
      const elementos = await this.activos.resumenPorIds(ids, tx);
      if (elementos.length !== ids.length || elementos.some((elemento) => elemento.estadoAdministrativo !== 'VIGENTE')) throw new ConflictException({ codigo: 'ELEMENTO_NO_VIGENTE_O_NO_ENCONTRADO' });
      for (const item of comando.elementos) {
        const actual = elementos.find((elemento) => elemento.id === item.elementoId);
        if (!actual || actual.ubicacionActualId !== item.origenId || actual.estadoUbicacion !== 'EN_UBICACION') throw new ConflictException({ codigo: 'ORIGEN_O_ESTADO_INVALIDO', elementoId: item.elementoId });
      }
      const movimiento = await tx.movimientoInterno.create({ data: { destinoId: destino.id, actorId: comando.actorId, observacion: comando.observacion, detalles: { create: comando.elementos.map((item) => ({ elementoId: item.elementoId, origenId: item.origenId })) } }, include: { detalles: true } });
      for (const item of comando.elementos) await this.activos.cambiarEstadoUbicacion({
        elementoId: item.elementoId, estadoDestino: EstadoUbicacion.EN_TRANSITO,
        fuenteId: movimiento.id, actorId: comando.actorId,
      }, tx);
      await this.eventos.auditar(tx, comando.actorId, 'MOVE', 'MovimientoInterno', movimiento.id, { destinoId: destino.id, detalles: movimiento.detalles.length, estado: movimiento.estado });
      return { movimiento, origenes: [...new Set(comando.elementos.map((item) => item.origenId))] };
    });
    await this.eventos.notificarMovimiento({ eventoClave: `movimiento:${resultado.movimiento.id}:creado`, tipo: 'MOVIMIENTO_CREADO', enlace: `/inventarios/movimientos/${resultado.movimiento.id}`, actorId: comando.actorId, origenes: resultado.origenes, destinoId: comando.destinoId });
    return resultado.movimiento;
  }

  async listar(estado?: EstadoMovimientoInterno, origenId?: string, destinoId?: string, usuarioPendiente?: string, usuario?: UsuarioCosmos) {
    return this.prisma.$transaction(async (tx) => {
    const aulas = usuario && !usuario.administrador && !usuario.aulas.has('*') ? [...usuario.aulas] : undefined;
    const items = await tx.movimientoInterno.findMany({
      where: {
        ...(aulas ? { OR: [{ destinoId: { in: aulas } }, { detalles: { some: { origenId: { in: aulas } } } }] } : {}),
        ...(estado ? { estado } : {}),
        ...(destinoId ? { destinoId } : {}),
        ...(origenId ? { detalles: { some: { origenId } } } : {}),
        ...(usuarioPendiente ? { detalles: { some: { OR: [{ confirmadoPorId: usuarioPendiente }, { resueltoPorId: usuarioPendiente }] } } } : {}),
      }, include: { detalles: { where: aulas ? { OR: [{ origenId: { in: aulas } }, { movimiento: { destinoId: { in: aulas } } }] } : undefined } }, orderBy: { creadoEn: 'desc' },
    });
    const ubicaciones = new Map((await this.activos.ubicacionesPorIds(items.map((item) => item.destinoId), tx)).map((u) => [u.id, u]));
    return items.map((item) => { const destino = ubicaciones.get(item.destinoId); return { ...item,
      destino: destino ? { id: destino.id, nombre: destino.nombre } : null }; });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  }
  async detalle(id: string, usuario?: UsuarioCosmos) {
    return this.prisma.$transaction(async (tx) => {
    const aulas = usuario && !usuario.administrador && !usuario.aulas.has('*') ? [...usuario.aulas] : undefined;
    const item = await tx.movimientoInterno.findFirst({ where: { id, ...(aulas ? { OR: [{ destinoId: { in: aulas } }, { detalles: { some: { origenId: { in: aulas } } } }] } : {}) }, include: { detalles: { where: aulas ? { OR: [{ origenId: { in: aulas } }, { movimiento: { destinoId: { in: aulas } } }] } : undefined } } });
    if (!item) throw new NotFoundException({ codigo: 'MOVIMIENTO_NO_ENCONTRADO' });
    const ids = [item.destinoId, ...item.detalles.flatMap((d) => d.ubicacionFinalId ? [d.origenId, d.ubicacionFinalId] : [d.origenId])];
    const ubicaciones = new Map((await this.activos.ubicacionesPorIds(ids, tx)).map((u) => [u.id, u]));
    const elementos = await this.activos.resumenPorIds(item.detalles.map((detalle) => detalle.elementoId), tx, false);
    const porId = new Map(elementos.map((elemento) => [elemento.id, elemento]));
    return { ...item, destino: ubicaciones.get(item.destinoId) ?? null, detalles: item.detalles.map((detalle) => {
      const elemento = porId.get(detalle.elementoId); if (!elemento) throw new NotFoundException({ codigo: 'ELEMENTO_NO_ENCONTRADO' });
      return { ...detalle, origen: ubicaciones.get(detalle.origenId) ?? null,
        ubicacionFinal: detalle.ubicacionFinalId ? ubicaciones.get(detalle.ubicacionFinalId) ?? null : null,
        elemento: { id: elemento.id, nombre: elemento.nombre, placa: elemento.placa } };
    }) };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  }

  async confirmar(id: string, comando: ConfirmarMovimiento, usuario?: UsuarioCosmos) {
    this.autorizacion.exigirActor(usuario, comando.actorId);
    const resultado = await this.prisma.$transaction(async (tx) => {
      const detalle = await tx.movimientoInternoDetalle.findFirst({ where: { id: comando.detalleId, movimientoId: id }, include: { movimiento: true } });
      if (!detalle) throw new NotFoundException({ codigo: 'DETALLE_MOVIMIENTO_NO_ENCONTRADO' });
      this.autorizacion.exigirAulas(usuario, [detalle.movimiento.destinoId]);
      if (detalle.estado !== EstadoDetalleMovimiento.EN_TRANSITO) return { actualizado: detalle, origenId: detalle.origenId, destinoId: detalle.movimiento.destinoId, notificar: false }; // idempotente
      if (!comando.recibido && !comando.observacion) throw new BadRequestException({ codigo: 'OBSERVACION_NOVEDAD_REQUERIDA' });
      const estado = comando.recibido ? EstadoDetalleMovimiento.CONFIRMADO : EstadoDetalleMovimiento.CON_NOVEDAD;
      const actualizado = await tx.movimientoInternoDetalle.update({ where: { id: detalle.id }, data: { estado, confirmadoPorId: comando.actorId, confirmadoEn: new Date(), novedad: comando.recibido ? null : comando.observacion }, include: { movimiento: true } });
      if (comando.recibido) await this.activos.cambiarUbicacion({
        elementoId: detalle.elementoId, ubicacionDestinoId: detalle.movimiento.destinoId, ubicacionOrigenEsperadaId: detalle.origenId,
        fuente: 'MOVIMIENTO_INTERNO', fuenteId: id, actorId: comando.actorId,
      }, tx);
      else await this.activos.cambiarEstadoUbicacion({
        elementoId: detalle.elementoId, estadoDestino: EstadoUbicacion.CON_NOVEDAD_DE_TRASLADO,
        fuenteId: id, actorId: comando.actorId,
      }, tx);
      if (comando.recibido) await this.eventos.auditar(tx, comando.actorId, 'CONFIRM', 'MovimientoInternoDetalle', detalle.id, { movimientoId: id, estado: 'CONFIRMADO' });
      else await this.eventos.novedadMovimiento(tx, id, detalle.id, detalle.origenId, comando.actorId, comando.observacion!);
      await this.cerrarSiProcede(tx, id);
      return { actualizado, origenId: detalle.origenId, destinoId: detalle.movimiento.destinoId, notificar: true };
    });
    if (resultado.notificar) await this.eventos.notificarMovimiento({ eventoClave: `movimiento:${id}:detalle:${comando.detalleId}:${comando.recibido ? 'confirmado' : 'novedad'}`, tipo: comando.recibido ? 'MOVIMIENTO_CONFIRMADO' : 'NOVEDAD_TRASLADO', enlace: `/inventarios/movimientos/${id}`, actorId: comando.actorId, origenes: [resultado.origenId], destinoId: resultado.destinoId });
    return resultado.actualizado;
  }

  async resolver(id: string, detalleId: string, comando: ResolverNovedad, usuario?: UsuarioCosmos) {
    this.autorizacion.exigirActor(usuario, comando.actorId);
    const resultado = await this.prisma.$transaction(async (tx) => {
      const detalle = await tx.movimientoInternoDetalle.findFirst({ where: { id: detalleId, movimientoId: id } });
      if (!detalle) throw new NotFoundException({ codigo: 'DETALLE_MOVIMIENTO_NO_ENCONTRADO' });
      this.autorizacion.exigirAulas(usuario, [detalle.origenId, comando.ubicacionFinalId]);
      if (detalle.estado === EstadoDetalleMovimiento.RESUELTO) return { actualizado: detalle, origenId: detalle.origenId, notificar: false };
      if (detalle.estado !== EstadoDetalleMovimiento.CON_NOVEDAD) throw new ConflictException({ codigo: 'NOVEDAD_NO_PENDIENTE' });
      const ubicacion = await this.activos.ubicacionVigente(comando.ubicacionFinalId, tx);
      if (!ubicacion) throw new NotFoundException({ codigo: 'UBICACION_FINAL_NO_ENCONTRADA' });
      const actualizado = await tx.movimientoInternoDetalle.update({ where: { id: detalle.id }, data: { estado: 'RESUELTO', resueltoPorId: comando.actorId, resueltoEn: new Date(), ubicacionFinalId: ubicacion.id, observacion: comando.observacion } });
      await this.activos.cambiarUbicacion({
        elementoId: detalle.elementoId, ubicacionDestinoId: ubicacion.id, ubicacionOrigenEsperadaId: detalle.origenId,
        fuente: 'RESOLUCION_MOVIMIENTO', fuenteId: id, actorId: comando.actorId,
      }, tx);
      await this.eventos.resolverNovedadMovimiento(tx, id, detalle.id, comando.actorId);
      await this.cerrarSiProcede(tx, id); return { actualizado, origenId: detalle.origenId, notificar: true };
    });
    if (resultado.notificar) await this.eventos.notificarMovimiento({ eventoClave: `movimiento:${id}:detalle:${detalleId}:resuelto`, tipo: 'NOVEDAD_RESUELTA', enlace: `/inventarios/movimientos/${id}`, actorId: comando.actorId, origenes: [resultado.origenId], destinoId: comando.ubicacionFinalId });
    return resultado.actualizado;
  }
  private async cerrarSiProcede(tx: any, movimientoId: string) { const pendientes = await tx.movimientoInternoDetalle.count({ where: { movimientoId, estado: { in: ['EN_TRANSITO', 'CON_NOVEDAD'] } } }); if (pendientes === 0) await tx.movimientoInterno.update({ where: { id: movimientoId }, data: { estado: 'CERRADO', cerradoEn: new Date() } }); }
}
