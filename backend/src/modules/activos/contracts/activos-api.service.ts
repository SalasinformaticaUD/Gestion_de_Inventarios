import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { AuditService } from '../../../platform/audit/audit.service';
import { normalizarPlaca } from '../domain/normalizar-placa';
import { bloquearElemento, bloquearElementos } from '../domain/bloquear-elemento';
import { EstadoAdministrativo, EstadoObsolescencia, EstadoOperativo, EstadoResponsabilidad, EstadoUbicacion } from '../domain/estados';
import { ModuloOrigen, puedeTransicionar, TRANSICIONES_UBICACION } from '../domain/transiciones';
import type { ActivosApi, CambioEstadoUbicacionCmd, CambioResponsabilidadCmd, CambioUbicacionCmd, ElementoDetalle, ElementoResumen, TransaccionActivos } from './activos-api';

type Cliente = Prisma.TransactionClient;

const detalleInclude = {
  ubicacionActual: { select: { id: true, nombre: true } },
  asignacionesResponsable: {
    where: { vigenteHasta: null }, orderBy: { vigenteDesde: 'desc' }, take: 1,
    include: { profesorResponsable: { select: { id: true, nombre: true } } },
  },
} satisfies Prisma.ElementoInclude;

type ElementoDetalleDb = Prisma.ElementoGetPayload<{ include: typeof detalleInclude }>;

function resumen(elemento: {
  id: string; nombre: string; placa: string | null; ubicacionActualId: string | null;
  estadoAdministrativo: string; estadoUbicacion: string;
}): ElementoResumen {
  return {
    id: elemento.id, nombre: elemento.nombre, placa: elemento.placa,
    ubicacionActualId: elemento.ubicacionActualId,
    estadoAdministrativo: elemento.estadoAdministrativo as EstadoAdministrativo,
    estadoUbicacion: elemento.estadoUbicacion as EstadoUbicacion,
  };
}

function detalle(elemento: ElementoDetalleDb): ElementoDetalle {
  return {
    ...resumen(elemento),
    estados: {
      administrativo: elemento.estadoAdministrativo as EstadoAdministrativo,
      operativo: elemento.estadoOperativo as EstadoOperativo,
      obsolescencia: elemento.estadoObsolescencia as EstadoObsolescencia,
      ubicacion: elemento.estadoUbicacion as EstadoUbicacion,
      responsabilidad: elemento.estadoResponsabilidad as EstadoResponsabilidad,
    },
    ubicacionActual: elemento.ubicacionActual,
    responsableActual: elemento.asignacionesResponsable[0]?.profesorResponsable ?? null,
  };
}

@Injectable()
export class ActivosApiService implements ActivosApi {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  async profesoresPorIds(ids: ReadonlyArray<string>, tx?: TransaccionActivos) {
    if (!ids.length) return [];
    const db = tx === undefined ? this.prisma : tx as Prisma.TransactionClient;
    return db.profesorResponsable.findMany({ where: { id: { in: [...new Set(ids)] } },
      select: { id: true, nombre: true, creadoEn: true, actualizadoEn: true } });
  }

  async ubicacionesPorIds(ids: ReadonlyArray<string>, tx?: TransaccionActivos) {
    if (!ids.length) return [];
    const db = tx === undefined ? this.prisma : tx as Prisma.TransactionClient;
    return db.ubicacion.findMany({ where: { id: { in: [...new Set(ids)] } }, select: {
      id: true, nombre: true, tipo: true, vigenteDesde: true, vigenteHasta: true, creadoEn: true, actualizadoEn: true,
    } });
  }

  async bloquearConjunto(ids: ReadonlyArray<string>, tx: TransaccionActivos): Promise<void> {
    if (tx === undefined || tx === null) throw new Error('Se requiere una transacción para bloquear elementos');
    await bloquearElementos(tx as Prisma.TransactionClient, ids);
  }

  async resumenPorIds(ids: ReadonlyArray<string>, tx?: TransaccionActivos, bloquear = true): Promise<ReadonlyArray<ElementoResumen>> {
    if (ids.length === 0) return [];
    const cliente: Cliente = tx === undefined ? this.prisma : tx as Prisma.TransactionClient;
    if (tx !== undefined && bloquear) await bloquearElementos(cliente, ids);
    const encontrados = await cliente.elemento.findMany({ where: { id: { in: [...new Set(ids)] } } });
    const porId = new Map(encontrados.map((elemento) => [elemento.id, resumen(elemento)]));
    return ids.flatMap((id) => {
      const elemento = porId.get(id);
      return elemento ? [elemento] : [];
    });
  }

  async detallesPorIds(ids: ReadonlyArray<string>, tx?: TransaccionActivos): Promise<ReadonlyArray<ElementoDetalle>> {
    if (ids.length === 0) return [];
    const cliente: Cliente = tx === undefined ? this.prisma : tx as Prisma.TransactionClient;
    if (tx !== undefined) await bloquearElementos(cliente, ids);
    const encontrados = await cliente.elemento.findMany({
      where: { id: { in: [...new Set(ids)] } }, include: detalleInclude,
    });
    const porId = new Map(encontrados.map((elemento) => [elemento.id, detalle(elemento)]));
    return ids.flatMap((id) => {
      const elemento = porId.get(id);
      return elemento ? [elemento] : [];
    });
  }

  async detalle(id: string): Promise<ElementoDetalle | null> {
    const elemento = await this.prisma.elemento.findUnique({ where: { id }, include: detalleInclude });
    return elemento === null ? null : detalle(elemento);
  }

  async ubicacionVigente(id: string, tx?: TransaccionActivos): Promise<{ readonly id: string; readonly nombre: string } | null> {
    const cliente: Cliente = tx === undefined ? this.prisma : tx as Prisma.TransactionClient;
    return cliente.ubicacion.findFirst({
      where: { id, vigenteHasta: null }, select: { id: true, nombre: true },
    });
  }

  async buscarPorPlaca(placa: string): Promise<ReadonlyArray<ElementoResumen>> {
    const normalizada = normalizarPlaca(placa);
    if (normalizada === null) return [];
    const elementos = await this.prisma.elemento.findMany({
      where: { placaNormalizada: normalizada, vigenteHasta: null },
      orderBy: { id: 'asc' },
    });
    return elementos.map(resumen);
  }

  async cambiarUbicacion(comando: CambioUbicacionCmd, tx?: TransaccionActivos): Promise<ElementoDetalle> {
    return this.enTransaccion(tx, async (cliente) => {
      await bloquearElemento(cliente, comando.elementoId);
      const [elemento, ubicacion] = await Promise.all([
        cliente.elemento.findUnique({
          where: { id: comando.elementoId },
          include: { asignacionesUbicacion: { where: { vigenteHasta: null }, take: 1 } },
        }),
        cliente.ubicacion.findFirst({ where: { id: comando.ubicacionDestinoId, vigenteHasta: null }, select: { id: true } }),
      ]);
      if (elemento === null) throw new NotFoundException({ codigo: 'ELEMENTO_NO_ENCONTRADO' });
      if (ubicacion === null) throw new NotFoundException({ codigo: 'UBICACION_NO_ENCONTRADA' });
      this.exigirVigente(elemento);
      if (comando.ubicacionOrigenEsperadaId !== undefined && elemento.ubicacionActualId !== comando.ubicacionOrigenEsperadaId) {
        throw new ConflictException({ codigo: 'ORIGEN_O_ESTADO_INVALIDO' });
      }
      if ((comando.fuente === 'MOVIMIENTO_INTERNO' || comando.fuente === 'RESOLUCION_MOVIMIENTO') &&
          !puedeTransicionar(TRANSICIONES_UBICACION, elemento.estadoUbicacion, EstadoUbicacion.EN_UBICACION, ModuloOrigen.MOVIMIENTOS)) {
        throw new ConflictException({ codigo: 'TRANSICION_UBICACION_INVALIDA' });
      }
      if (elemento.ubicacionActualId === ubicacion.id && elemento.estadoUbicacion === 'EN_UBICACION') {
        return this.detalleDesde(cliente, elemento.id);
      }
      const anterior = elemento.asignacionesUbicacion[0];
      const instante = new Date(Math.max(Date.now(), (anterior?.vigenteDesde.getTime() ?? 0) + 1));
      if (anterior) await cliente.asignacionUbicacion.update({ where: { id: anterior.id }, data: { vigenteHasta: instante } });
      await cliente.asignacionUbicacion.create({ data: {
        elementoId: elemento.id, ubicacionId: ubicacion.id, fuente: comando.fuente,
        fuenteId: comando.fuenteId, actorId: comando.actorId, vigenteDesde: instante,
      } });
      await cliente.elemento.update({ where: { id: elemento.id }, data: {
        ubicacionActualId: ubicacion.id, estadoUbicacion: 'EN_UBICACION',
        estadosHistoricos: { create: {
          estadoAdministrativo: elemento.estadoAdministrativo,
          estadoOperativo: elemento.estadoOperativo,
          estadoObsolescencia: elemento.estadoObsolescencia,
          estadoUbicacion: 'EN_UBICACION',
          estadoResponsabilidad: elemento.estadoResponsabilidad,
          fuente: comando.fuente, fuenteId: comando.fuenteId, actorId: comando.actorId,
        } },
      } });
      await this.audit.registrar({
        actorId: comando.actorId, accion: 'MOVE', entidad: 'Elemento', entidadId: elemento.id,
        fuente: comando.fuente, valoresAntes: { ubicacionId: elemento.ubicacionActualId, estado: elemento.estadoUbicacion },
        valoresDespues: { ubicacionId: ubicacion.id, estado: 'EN_UBICACION', fuenteId: comando.fuenteId },
      }, cliente);
      return this.detalleDesde(cliente, elemento.id);
    });
  }

  async cambiarEstadoUbicacion(comando: CambioEstadoUbicacionCmd, tx?: TransaccionActivos): Promise<ElementoDetalle> {
    return this.enTransaccion(tx, async (cliente) => {
      await bloquearElemento(cliente, comando.elementoId);
      const elemento = await cliente.elemento.findUnique({ where: { id: comando.elementoId } });
      if (elemento === null) throw new NotFoundException({ codigo: 'ELEMENTO_NO_ENCONTRADO' });
      this.exigirVigente(elemento);
      if (!puedeTransicionar(TRANSICIONES_UBICACION, elemento.estadoUbicacion, comando.estadoDestino, ModuloOrigen.MOVIMIENTOS)) {
        throw new ConflictException({ codigo: 'TRANSICION_UBICACION_INVALIDA' });
      }
      await cliente.elemento.update({ where: { id: elemento.id }, data: {
        estadoUbicacion: comando.estadoDestino,
        estadosHistoricos: { create: {
          estadoAdministrativo: elemento.estadoAdministrativo,
          estadoOperativo: elemento.estadoOperativo,
          estadoObsolescencia: elemento.estadoObsolescencia,
          estadoUbicacion: comando.estadoDestino,
          estadoResponsabilidad: elemento.estadoResponsabilidad,
          fuente: 'MOVIMIENTO_INTERNO', fuenteId: comando.fuenteId, actorId: comando.actorId,
        } },
      } });
      await this.audit.registrar({
        actorId: comando.actorId, accion: 'MOVE', entidad: 'Elemento', entidadId: elemento.id,
        fuente: 'MOVIMIENTO_INTERNO', valoresAntes: { estado: elemento.estadoUbicacion },
        valoresDespues: { estado: comando.estadoDestino, fuenteId: comando.fuenteId },
      }, cliente);
      return this.detalleDesde(cliente, elemento.id);
    });
  }

  async cambiarResponsabilidad(comando: CambioResponsabilidadCmd, tx?: TransaccionActivos): Promise<ElementoDetalle> {
    return this.enTransaccion(tx, async (cliente) => {
      await bloquearElemento(cliente, comando.elementoId);
      const elemento = await cliente.elemento.findUnique({
        where: { id: comando.elementoId },
        include: { asignacionesResponsable: { where: { vigenteHasta: null }, take: 1 } },
      });
      if (elemento === null) throw new NotFoundException({ codigo: 'ELEMENTO_NO_ENCONTRADO' });
      this.exigirVigente(elemento);
      if (comando.estadoResponsabilidad === EstadoResponsabilidad.CONFIRMADO && !comando.profesorResponsableDestinoId) {
        throw new ConflictException({ codigo: 'RESPONSABLE_REQUERIDO' });
      }
      if (comando.profesorResponsableDestinoId) {
        const profesor = await cliente.profesorResponsable.findUnique({
          where: { id: comando.profesorResponsableDestinoId }, select: { id: true },
        });
        if (profesor === null) throw new NotFoundException({ codigo: 'PROFESOR_NO_ENCONTRADO' });
      }
      const anterior = elemento.asignacionesResponsable[0];
      if (comando.profesorResponsableAnteriorId !== undefined &&
          anterior?.profesorResponsableId !== comando.profesorResponsableAnteriorId) {
        throw new ConflictException({ codigo: 'RESPONSABLE_ACTUAL_INVALIDO' });
      }
      if (anterior?.profesorResponsableId === comando.profesorResponsableDestinoId &&
          anterior.estado === comando.estadoResponsabilidad && anterior.fuente === comando.fuente &&
          anterior.fuenteId === comando.fuenteId) return this.detalleDesde(cliente, elemento.id);
      const instante = comando.fechaEfectiva ?? new Date(Math.max(Date.now(), (anterior?.vigenteDesde.getTime() ?? 0) + 1));
      if (Number.isNaN(instante.getTime()) || instante.getTime() > Date.now() ||
          (anterior && instante.getTime() <= anterior.vigenteDesde.getTime())) {
        throw new ConflictException({ codigo: 'FECHA_EFECTIVA_INVALIDA' });
      }
      if (anterior) await cliente.asignacionResponsable.update({ where: { id: anterior.id }, data: { vigenteHasta: instante } });
      await cliente.asignacionResponsable.create({ data: {
        elementoId: elemento.id, profesorResponsableId: comando.profesorResponsableDestinoId,
        estado: comando.estadoResponsabilidad, fuente: comando.fuente,
        fuenteId: comando.fuenteId, actorId: comando.actorId, vigenteDesde: instante,
      } });
      await cliente.elemento.update({ where: { id: elemento.id }, data: {
        estadoResponsabilidad: comando.estadoResponsabilidad,
        estadosHistoricos: { create: {
          estadoAdministrativo: elemento.estadoAdministrativo,
          estadoOperativo: elemento.estadoOperativo,
          estadoObsolescencia: elemento.estadoObsolescencia,
          estadoUbicacion: elemento.estadoUbicacion,
          estadoResponsabilidad: comando.estadoResponsabilidad,
          fuente: comando.fuente, fuenteId: comando.fuenteId, actorId: comando.actorId,
        } },
      } });
      await this.audit.registrar({
        actorId: comando.actorId, accion: comando.fuente === 'TRASPASO' ? 'TRANSFER' : 'UPDATE',
        entidad: 'Elemento', entidadId: elemento.id, fuente: comando.fuente,
        valoresAntes: { profesorResponsableId: anterior?.profesorResponsableId ?? null, estado: elemento.estadoResponsabilidad },
        valoresDespues: { profesorResponsableId: comando.profesorResponsableDestinoId,
          estado: comando.estadoResponsabilidad, fechaEfectiva: instante, fuenteId: comando.fuenteId },
      }, cliente);
      return this.detalleDesde(cliente, elemento.id);
    });
  }

  async cambiarVigencia(id: string, vigente: boolean, fuenteId: string, actorId: string, tx?: TransaccionActivos, fechaEfectiva?: Date): Promise<ElementoDetalle> {
    return this.enTransaccion(tx, async (cliente) => {
      await bloquearElemento(cliente, id);
      const elemento = await cliente.elemento.findUnique({ where: { id } });
      if (elemento === null) throw new NotFoundException({ codigo: 'ELEMENTO_NO_ENCONTRADO' });
      if (vigente) {
        if (elemento.vigenteHasta !== null || elemento.estadoAdministrativo !== 'VIGENTE') {
          throw new ConflictException({ codigo: 'BAJA_NO_REVERSIBLE' });
        }
        return this.detalleDesde(cliente, id);
      }
      if (fechaEfectiva && (!Number.isFinite(fechaEfectiva.getTime()) || fechaEfectiva > new Date() ||
          fechaEfectiva <= elemento.vigenteDesde || elemento.vigenteHasta || elemento.estadoAdministrativo !== 'VIGENTE')) {
        throw new ConflictException({ codigo: 'FECHA_EFECTIVA_BAJA_INCOMPATIBLE' });
      }
      if (elemento.vigenteHasta !== null) return this.detalleDesde(cliente, id);
      const cierre = fechaEfectiva ?? new Date(Math.max(Date.now(), elemento.vigenteDesde.getTime() + 1));
      await cliente.elemento.update({ where: { id }, data: {
        estadoAdministrativo: 'DADO_DE_BAJA', vigenteHasta: cierre,
        estadosHistoricos: { create: {
          estadoAdministrativo: 'DADO_DE_BAJA',
          estadoOperativo: elemento.estadoOperativo,
          estadoObsolescencia: elemento.estadoObsolescencia,
          estadoUbicacion: elemento.estadoUbicacion,
          estadoResponsabilidad: elemento.estadoResponsabilidad,
          fuente: 'BAJA', fuenteId, actorId,
        } },
      } });
      await this.audit.registrar({
        actorId, accion: 'DISCHARGE', entidad: 'Elemento', entidadId: id, fuente: 'BAJA',
        valoresAntes: { estadoAdministrativo: elemento.estadoAdministrativo },
        valoresDespues: { estadoAdministrativo: 'DADO_DE_BAJA', fuenteId, fechaEfectiva: cierre },
      }, cliente);
      return this.detalleDesde(cliente, id);
    });
  }

  private exigirVigente(elemento: { vigenteHasta: Date | null; estadoAdministrativo: string }) {
    if (elemento.vigenteHasta !== null || elemento.estadoAdministrativo !== 'VIGENTE') {
      throw new ConflictException({ codigo: 'ELEMENTO_NO_VIGENTE' });
    }
  }

  private async detalleDesde(cliente: Cliente, id: string): Promise<ElementoDetalle> {
    const elemento = await cliente.elemento.findUniqueOrThrow({ where: { id }, include: detalleInclude });
    return detalle(elemento);
  }

  private enTransaccion<T>(tx: TransaccionActivos, operacion: (cliente: Cliente) => Promise<T>): Promise<T> {
    if (tx === undefined) return this.prisma.$transaction((cliente) => operacion(cliente));
    return operacion(tx as Prisma.TransactionClient);
  }
}
