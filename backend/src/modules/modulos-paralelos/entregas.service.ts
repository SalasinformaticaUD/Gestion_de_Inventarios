import { bloquearInsumos } from './bloquear-insumos';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { EventosModulosParalelosService } from './eventos-modulos-paralelos.service';
@Injectable()
export class EntregasService {
  constructor(private readonly prisma: PrismaService, private readonly eventos: EventosModulosParalelosService) {}
  async listar(desde?: Date, hasta?: Date, receptor?: string, insumoId?: string) { return this.prisma.entregaBodega.findMany({ where: { ...((desde || hasta) ? { creadaEn: { ...(desde ? { gte: desde } : {}), ...(hasta ? { lte: hasta } : {}) } } : {}), ...(receptor ? { OR: [{ receptorId: receptor }, { receptorNombre: { contains: receptor, mode: 'insensitive' } }] } : {}), ...(insumoId ? { detalles: { some: { insumoId } } } : {}) }, include: { detalles: true }, orderBy: { creadaEn: 'desc' } }); }
  async detalle(id: string) { const e = await this.prisma.entregaBodega.findUnique({ where: { id }, include: { detalles: { include: { insumo: true } } } }); if (!e) throw new NotFoundException({ codigo: 'ENTREGA_NO_ENCONTRADA' }); return e; }
  async crear(receptorNombre: string, actorId: string, detalles: { insumoId: string; solicitada: number }[], receptor?: { id?: string; identificacion?: string; dependencia?: string; contacto?: string }) { if (!receptorNombre.trim() || !detalles.length || detalles.some((d) => !Number.isInteger(d.solicitada) || d.solicitada <= 0) || new Set(detalles.map((d) => d.insumoId)).size !== detalles.length) throw new BadRequestException({ codigo: 'ENTREGA_INVALIDA' }); return this.prisma.$transaction(async (tx) => { const creada = await tx.entregaBodega.create({ data: { receptorNombre: receptorNombre.trim(), receptorId: receptor?.id?.trim() || null, receptorIdentificacion: receptor?.identificacion?.trim() || null, receptorDependencia: receptor?.dependencia?.trim() || null, receptorContacto: receptor?.contacto?.trim() || null, actorId, detalles: { create: detalles } }, include: { detalles: true } }); await this.eventos.auditar(tx, actorId, 'DELIVER', 'EntregaBodega', creada.id, { estado: creada.estado, detalles: creada.detalles.length }); return creada; }); }
  async confirmar(id: string, actorId: string, detalles: { detalleId: string; entregada: number; observacion?: string }[]) {
    const resultado = await this.prisma.$transaction(async (tx) => {
      // Serializa las confirmaciones de la misma cabecera antes de comprobar su estado.
      await tx.$queryRaw`SELECT id FROM "EntregaBodega" WHERE id = ${id}::uuid FOR UPDATE`;
      const cabecera = await tx.entregaBodega.findUnique({ where: { id }, include: { detalles: { include: { insumo: true } } } });
      if (!cabecera) throw new NotFoundException({ codigo: 'ENTREGA_NO_ENCONTRADA' });
      if (cabecera.estado !== 'PENDIENTE') return { confirmada: cabecera, notificar: false };
      await bloquearInsumos(tx, cabecera.detalles.map((detalle) => detalle.insumoId));
      // No se reutilizan existencias leídas antes de adquirir todos los bloqueos.
      const entrega = await tx.entregaBodega.findUnique({ where: { id }, include: { detalles: { include: { insumo: true } } } });
      if (!entrega) throw new NotFoundException({ codigo: 'ENTREGA_NO_ENCONTRADA' });
      if (entrega.estado !== 'PENDIENTE') return { confirmada: entrega, notificar: false };
      if (detalles.length !== entrega.detalles.length) throw new BadRequestException({ codigo: 'DETALLES_INCOMPLETOS' });
      for (const actual of entrega.detalles) {
        const recibido = detalles.find((d) => d.detalleId === actual.id);
        if (!recibido || !Number.isInteger(recibido.entregada) || recibido.entregada < 0 || recibido.entregada > actual.solicitada || recibido.entregada > actual.insumo.saldoNormalizado || (recibido.entregada < actual.solicitada && !recibido.observacion)) throw new ConflictException({ codigo: 'CANTIDAD_ENTREGA_INVALIDA' });
      }
      for (const actual of entrega.detalles) {
        const recibido = detalles.find((d) => d.detalleId === actual.id)!;
        const saldo = actual.insumo.saldoNormalizado - recibido.entregada;
        const cerradas = Math.floor(saldo / actual.insumo.factorUnidades);
        const sueltas = saldo % actual.insumo.factorUnidades;
        await tx.insumoBodega.update({ where: { id: actual.insumoId }, data: { existenciasCerradas: cerradas, unidadesSueltas: sueltas, saldoNormalizado: saldo, kardex: { create: { tipo: 'ENTREGA', cerradasDelta: cerradas - actual.insumo.existenciasCerradas, unidadesDelta: sueltas - actual.insumo.unidadesSueltas, saldoNormalizado: saldo, actorId } } } });
        await tx.entregaBodegaDetalle.update({ where: { id: actual.id }, data: { entregada: recibido.entregada, observacion: recibido.observacion } });
      }
      const tieneNovedad = detalles.some((d) => d.observacion);
      const confirmada = await tx.entregaBodega.update({ where: { id }, data: { estado: tieneNovedad ? 'CON_NOVEDAD' : 'CONFIRMADA', confirmadaEn: new Date() } });
      await this.eventos.auditar(tx, actorId, 'CONFIRM', 'EntregaBodega', id, { estado: confirmada.estado, detalles: detalles.length });
      return { confirmada, notificar: true };
    }, { isolationLevel: 'ReadCommitted' });
    if (resultado.notificar) {
      await this.eventos.notificarBodega?.({
        eventoClave: `entrega:${id}:${resultado.confirmada.estado.toLowerCase()}`,
        tipo: resultado.confirmada.estado === 'CON_NOVEDAD' ? 'ENTREGA_CON_NOVEDAD' : 'ENTREGA_CONFIRMADA',
        enlace: `/inventarios/bodega/entregas/${id}`,
        actorId,
      });
    }
    return resultado.confirmada;
  }
}
