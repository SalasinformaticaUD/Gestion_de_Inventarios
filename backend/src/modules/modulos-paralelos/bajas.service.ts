import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, EstadoBaja } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ACTIVOS_API } from '../activos/contracts/activos-api';
import type { ActivosApi } from '../activos/contracts/activos-api';
import { EventosModulosParalelosService } from './eventos-modulos-paralelos.service';
@Injectable()
export class BajasService {
  constructor(private readonly prisma: PrismaService, @Inject(ACTIVOS_API) private readonly activos: ActivosApi, private readonly eventos: EventosModulosParalelosService) {}
  async listar(estado?: EstadoBaja, desde?: Date, hasta?: Date) { return this.prisma.baja.findMany({ where: { ...(estado ? { estado } : {}), ...((desde || hasta) ? { creadoEn: { ...(desde ? { gte: desde } : {}), ...(hasta ? { lte: hasta } : {}) } } : {}) }, include: { detalles: true }, orderBy: { creadoEn: 'desc' } }); }
  async detalle(id: string) { const baja = await this.prisma.baja.findUnique({ where: { id }, include: { evidencia: true, detalles: true } }); if (!baja) throw new NotFoundException({ codigo: 'BAJA_NO_ENCONTRADA' }); const elementos = await this.activos.resumenPorIds(baja.detalles.map((detalle) => detalle.elementoId)); const porId = new Map(elementos.map((elemento) => [elemento.id, elemento])); return { ...baja, detalles: baja.detalles.map((detalle) => { const elemento = porId.get(detalle.elementoId); if (!elemento) throw new NotFoundException({ codigo: 'ELEMENTO_NO_ENCONTRADO' }); return { ...detalle, elemento: { id: elemento.id, nombre: elemento.nombre, placa: elemento.placa } }; }) }; }
  async crear(elementoIds: string[], motivo: string, actorId: string, observacion?: string) { if (!motivo.trim() || !elementoIds.length || new Set(elementoIds).size !== elementoIds.length) throw new BadRequestException({ codigo: 'BAJA_INVALIDA' }); return this.prisma.$transaction(async (tx) => { const elementos = await this.activos.resumenPorIds(elementoIds, tx); if (elementos.length !== elementoIds.length || elementos.some((elemento) => elemento.estadoAdministrativo !== 'VIGENTE')) throw new ConflictException({ codigo: 'ELEMENTO_NO_APLICABLE' }); const creada = await tx.baja.create({ data: { motivo: motivo.trim(), observacion, actorId, detalles: { create: elementoIds.map((elementoId) => ({ elementoId })) }, }, include: { detalles: true } }); await this.eventos.auditar(tx, actorId, 'DISCHARGE', 'Baja', creada.id, { estado: creada.estado, elementos: creada.detalles.length }); return creada; }); }
  async generarDocumento(id: string, actorId?: string) {
    const modelo = await this.detalle(id);
    await this.prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "Baja" WHERE id = ${id}::uuid FOR UPDATE`;
      const antes = await tx.baja.findUniqueOrThrow({ where: { id } });
      if (antes.estado === 'APLICADA') throw new ConflictException({ codigo: 'BAJA_APLICADA' });
      const actual = await tx.baja.update({ where: { id }, data: { documentoGeneradoEn: antes.documentoGeneradoEn ?? new Date(), estado: antes.evidenciaId ? 'EVIDENCIA_CARGADA' : 'DOCUMENTO_GENERADO' } });
      if (actorId) await this.eventos.auditar(tx, actorId, 'EXPORT', 'Baja', id, { estado: actual.estado, tipoSalida: 'MODELO_DOCUMENTAL' }, { estado: antes.estado });
    });
    return { bajaId: id, motivo: modelo.motivo, observacion: modelo.observacion ?? '', elementos: modelo.detalles.map(d => ({ id: d.elemento.id, nombre: d.elemento.nombre, placa: d.elemento.placa ?? '' })), generadoEn: new Date() };
  }
  async adjuntarEvidencia(id: string, evidenciaId: string, actorId?: string) {
    return this.prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "Baja" WHERE id = ${id}::uuid FOR UPDATE`;
      const antes = await tx.baja.findUnique({ where: { id } });
      if (!antes) throw new NotFoundException({ codigo: 'BAJA_NO_ENCONTRADA' });
      if (antes.estado === 'APLICADA') { if (antes.evidenciaId !== evidenciaId) throw new ConflictException({ codigo: 'BAJA_APLICADA' }); return antes; }
      if (!await tx.archivoAlmacenado.findFirst({ where: { id: evidenciaId, tipo: 'BAJA' }, select: { id: true } })) throw new NotFoundException({ codigo: 'EVIDENCIA_BAJA_NO_ENCONTRADA' });
      if (antes.evidenciaId && antes.evidenciaId !== evidenciaId) throw new ConflictException({ codigo: 'EVIDENCIA_YA_ASOCIADA' });
      const actual = await tx.baja.update({ where: { id }, data: { evidenciaId, estado: 'EVIDENCIA_CARGADA' } });
      if (actorId) await this.eventos.auditar(tx, actorId, 'UPDATE', 'Baja', id, { evidenciaId, estado: actual.estado }, { evidenciaId: antes.evidenciaId, estado: antes.estado });
      return actual;
    });
  }
  async aplicar(id: string, actorId: string) { return this.prisma.$transaction(async (tx) => { const baja = await tx.baja.findUnique({ where: { id }, include: { detalles: true } }); if (!baja) throw new NotFoundException({ codigo: 'BAJA_NO_ENCONTRADA' }); if (baja.estado === 'APLICADA') return baja; if (!baja.evidenciaId) throw new ConflictException({ codigo: 'EVIDENCIA_BAJA_REQUERIDA' }); const elementos = await this.activos.resumenPorIds(baja.detalles.map((d) => d.elementoId), tx); if (elementos.length !== baja.detalles.length || elementos.some((elemento) => elemento.estadoAdministrativo !== 'VIGENTE')) throw new ConflictException({ codigo: 'ELEMENTO_NO_APLICABLE' }); for (const e of elementos) await this.activos.cambiarVigencia(e.id, false, id, actorId, tx); const aplicada = await tx.baja.update({ where: { id }, data: { estado: 'APLICADA', aplicadoEn: new Date() } }); await this.eventos.auditar(tx, actorId, 'APPLY', 'Baja', id, { estadoAnterior: baja.estado, estado: 'APLICADA', motivo: baja.motivo, evidenciaId: baja.evidenciaId, elementos: elementos.length }); return aplicada; }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }); }
}
