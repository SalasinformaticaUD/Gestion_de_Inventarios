import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, EstadoTraspasoResponsabilidad } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ACTIVOS_API, EstadoResponsabilidad } from '../activos/contracts/activos-api';
import type { ActivosApi } from '../activos/contracts/activos-api';
import { EventosModulosParalelosService } from './eventos-modulos-paralelos.service';

export interface CrearTraspaso { profesorEntregaId: string; profesorRecibeId: string; elementoIds: string[]; actorId: string; observacion?: string; }
@Injectable()
export class TraspasosResponsabilidadService {
  constructor(private readonly prisma: PrismaService, @Inject(ACTIVOS_API) private readonly activos: ActivosApi, private readonly eventos: EventosModulosParalelosService) {}
  async listar(estado?: EstadoTraspasoResponsabilidad, profesorId?: string) {
    return this.prisma.$transaction(async (tx) => {
    const items = await tx.traspasoResponsabilidad.findMany({ where: { ...(estado ? { estado } : {}), ...(profesorId ? { OR: [{ profesorEntregaId: profesorId }, { profesorRecibeId: profesorId }] } : {}) }, include: { _count: { select: { detalles: true } } }, orderBy: { creadoEn: 'desc' } });
    const profesores = new Map((await this.activos.profesoresPorIds(items.flatMap((item) => [item.profesorEntregaId, item.profesorRecibeId]), tx)).map((p) => [p.id, p]));
    return items.map((item) => ({ ...item, profesorEntrega: profesores.get(item.profesorEntregaId) ?? null, profesorRecibe: profesores.get(item.profesorRecibeId) ?? null }));
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  }
  async detalle(id: string) {
    return this.prisma.$transaction(async (tx) => {
    const traspaso = await tx.traspasoResponsabilidad.findUnique({ where: { id }, include: { evidenciaFirmada: true, detalles: true } });
    if (!traspaso) throw new NotFoundException({ codigo: 'TRASPASO_NO_ENCONTRADO' });
    const profesores = new Map((await this.activos.profesoresPorIds([traspaso.profesorEntregaId, traspaso.profesorRecibeId], tx)).map((p) => [p.id, p]));
    const elementos = await this.activos.resumenPorIds(traspaso.detalles.map((detalle) => detalle.elementoId), tx, false);
    const porId = new Map(elementos.map((elemento) => [elemento.id, elemento]));
    return { ...traspaso, profesorEntrega: profesores.get(traspaso.profesorEntregaId) ?? null,
      profesorRecibe: profesores.get(traspaso.profesorRecibeId) ?? null,
      detalles: traspaso.detalles.map((detalle) => { const elemento = porId.get(detalle.elementoId); if (!elemento) throw new NotFoundException({ codigo: 'ELEMENTO_NO_ENCONTRADO' }); return { ...detalle, elemento: { id: elemento.id, nombre: elemento.nombre, placa: elemento.placa, ubicacionActualId: elemento.ubicacionActualId } }; }) };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  }
  async crear(input: CrearTraspaso) { if (input.profesorEntregaId === input.profesorRecibeId) throw new BadRequestException({ codigo: 'RESPONSABLES_IGUALES' }); if (!input.elementoIds.length || new Set(input.elementoIds).size !== input.elementoIds.length) throw new BadRequestException({ codigo: 'ELEMENTOS_INVALIDOS' }); return this.prisma.$transaction(async (tx) => { const profesores = await this.activos.profesoresPorIds([input.profesorEntregaId, input.profesorRecibeId], tx); if (profesores.length !== 2) throw new NotFoundException({ codigo: 'PROFESOR_NO_ENCONTRADO' }); const elementos = await this.activos.detallesPorIds(input.elementoIds, tx); if (elementos.length !== input.elementoIds.length || elementos.some((elemento) => elemento.estadoAdministrativo !== 'VIGENTE')) throw new ConflictException({ codigo: 'ELEMENTO_NO_VIGENTE_O_NO_ENCONTRADO' }); for (const elemento of elementos) if (elemento.responsableActual?.id !== input.profesorEntregaId) throw new ConflictException({ codigo: 'RESPONSABLE_ACTUAL_INVALIDO', elementoId: elemento.id }); const creado = await tx.traspasoResponsabilidad.create({ data: { profesorEntregaId: input.profesorEntregaId, profesorRecibeId: input.profesorRecibeId, actorId: input.actorId, observacion: input.observacion, detalles: { create: elementos.map((elemento) => ({ elementoId: elemento.id, responsableAnteriorId: input.profesorEntregaId })) } }, include: { detalles: true } }); await this.eventos.auditar(tx, input.actorId, 'TRANSFER', 'TraspasoResponsabilidad', creado.id, { estado: creado.estado, elementos: creado.detalles.length }); return creado; }); }
  async generarDocumento(id: string, actorId?: string) {
    const modelo = await this.detalle(id);
    await this.prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "TraspasoResponsabilidad" WHERE id = ${id}::uuid FOR UPDATE`;
      const antes = await tx.traspasoResponsabilidad.findUniqueOrThrow({ where: { id } });
      if (antes.estado === 'APLICADO') throw new ConflictException({ codigo: 'TRASPASO_APLICADO' });
      const actual = await tx.traspasoResponsabilidad.update({ where: { id }, data: { documentoGeneradoEn: antes.documentoGeneradoEn ?? new Date(), estado: antes.evidenciaFirmadaId ? 'EVIDENCIA_CARGADA' : 'DOCUMENTO_GENERADO' } });
      if (actorId) await this.eventos.auditar(tx, actorId, 'EXPORT', 'TraspasoResponsabilidad', id, { estado: actual.estado, tipoSalida: 'MODELO_DOCUMENTAL' }, { estado: antes.estado });
    });
    return { traspasoId: id, profesorEntrega: modelo.profesorEntrega, profesorRecibe: modelo.profesorRecibe, elementos: modelo.detalles.map(d => d.elemento), generadoEn: new Date() };
  }
  async adjuntarEvidencia(id: string, evidenciaId: string, fechaEfectivaFirmada: Date, actorId?: string) {
    return this.prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "TraspasoResponsabilidad" WHERE id = ${id}::uuid FOR UPDATE`;
      const antes = await tx.traspasoResponsabilidad.findUnique({ where: { id } });
      if (!antes) throw new NotFoundException({ codigo: 'TRASPASO_NO_ENCONTRADO' });
      if (antes.estado === 'APLICADO') { if (antes.evidenciaFirmadaId !== evidenciaId) throw new ConflictException({ codigo: 'TRASPASO_APLICADO' }); return antes; }
      if (!await tx.archivoAlmacenado.findFirst({ where: { id: evidenciaId, tipo: 'TRASPASO' }, select: { id: true } })) throw new NotFoundException({ codigo: 'EVIDENCIA_FIRMADA_NO_ENCONTRADA' });
      if (antes.evidenciaFirmadaId && antes.evidenciaFirmadaId !== evidenciaId) throw new ConflictException({ codigo: 'EVIDENCIA_YA_ASOCIADA' });
      const actual = await tx.traspasoResponsabilidad.update({ where: { id }, data: { evidenciaFirmadaId: evidenciaId, fechaEfectivaFirmada, estado: 'EVIDENCIA_CARGADA' } });
      if (actorId) await this.eventos.auditar(tx, actorId, 'UPDATE', 'TraspasoResponsabilidad', id, { evidenciaFirmadaId: evidenciaId, fechaEfectivaFirmada, estado: actual.estado }, { evidenciaFirmadaId: antes.evidenciaFirmadaId, estado: antes.estado });
      return actual;
    });
  }
  async aplicar(id: string, actorId: string) { return this.prisma.$transaction(async (tx) => { const traspaso = await tx.traspasoResponsabilidad.findUnique({ where: { id }, include: { detalles: true } }); if (!traspaso) throw new NotFoundException({ codigo: 'TRASPASO_NO_ENCONTRADO' }); if (traspaso.estado === 'APLICADO') return traspaso; if (!traspaso.evidenciaFirmadaId || !traspaso.fechaEfectivaFirmada) throw new ConflictException({ codigo: 'EVIDENCIA_FIRMADA_REQUERIDA' }); const elementos = await this.activos.detallesPorIds(traspaso.detalles.map((d) => d.elementoId), tx); if (elementos.length !== traspaso.detalles.length || elementos.some((e) => e.estadoAdministrativo !== 'VIGENTE' || e.responsableActual?.id !== traspaso.profesorEntregaId)) throw new ConflictException({ codigo: 'ELEMENTO_NO_APLICABLE' }); for (const elemento of elementos) await this.activos.cambiarResponsabilidad({ elementoId: elemento.id, profesorResponsableAnteriorId: traspaso.profesorEntregaId, profesorResponsableDestinoId: traspaso.profesorRecibeId, estadoResponsabilidad: EstadoResponsabilidad.CONFIRMADO, fuente: 'TRASPASO', fuenteId: id, actorId, fechaEfectiva: traspaso.fechaEfectivaFirmada }, tx);
      const aplicado = await tx.traspasoResponsabilidad.update({ where: { id }, data: { estado: 'APLICADO', aplicadoEn: new Date() } });
      await this.eventos.auditar(tx, actorId, 'APPLY', 'TraspasoResponsabilidad', id, { estado: 'APLICADO', profesorAnteriorId: traspaso.profesorEntregaId, profesorNuevoId: traspaso.profesorRecibeId, fechaEfectivaFirmada: traspaso.fechaEfectivaFirmada, elementos: elementos.length });
      return aplicado;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }); }
}
