import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { planUbicacionHistorica } from './plan-ubicacion-historica';

@Injectable()
export class UbicacionHistoricaService {
  /** Invocar bajo bloquearElemento en la transacción que guarda antecedente y auditoría. */
  async evaluar(tx: Prisma.TransactionClient, elementoId: string, ubicacionId: string, fecha: Date) {
    const elemento = await tx.elemento.findUnique({ where: { id: elementoId }, select: {
      id: true, vigenteDesde: true, vigenteHasta: true, ubicacionActualId: true, estadoUbicacion: true, estadoAdministrativo: true,
    } });
    if (!elemento) throw new NotFoundException({ codigo: 'ELEMENTO_NO_ENCONTRADO' });
    const periodos = await tx.asignacionUbicacion.findMany({ where: { elementoId }, orderBy: [{ vigenteDesde: 'asc' }, { id: 'asc' }], select: { id: true, ubicacionId: true, vigenteDesde: true, vigenteHasta: true } });
    const verificaciones = await tx.verificacion.findMany({ where: { elementoId, verificadaEn: { gte: fecha } },
      select: { id: true, verificadaEn: true, ubicacionObservadaId: true } });
    const estados = await tx.estadoHistoricoElemento.findMany({ where: { elementoId, registradoEn: { gte: fecha }, estadoUbicacion: { in: ['EN_TRANSITO', 'CON_NOVEDAD_DE_TRASLADO'] } }, select: { id: true, registradoEn: true, fuente: true } });
    const posteriores = [
      ...verificaciones.map((v) => ({ id: v.id, fecha: v.verificadaEn, ubicacionId: v.ubicacionObservadaId, fuente: 'VERIFICACION' })),
      ...estados.map((e) => ({ id: e.id, fecha: e.registradoEn, fuente: e.fuente })),
    ];
    const plan = elemento.estadoAdministrativo === 'DADO_DE_BAJA' && !elemento.vigenteHasta
      ? { permitido: false as const, motivo: 'VIGENCIA_ADMINISTRATIVA_INCONSISTENTE' }
      : planUbicacionHistorica({ ...elemento, ubicacionId, fecha, periodos, posteriores });
    return { plan, historia: { periodos, posteriores }, elemento };
  }

  async incorporar(tx: Prisma.TransactionClient, elementoId: string, ubicacionId: string, fecha: Date, fuenteId: string, actorId: string) {
    const { plan } = await this.evaluar(tx, elementoId, ubicacionId, fecha);
    if (!plan.permitido) throw new ConflictException({ codigo: plan.motivo, detalle: plan });
    if (plan.operacion === 'CORROBORAR') return { asignacionId: plan.asignacionId, operacion: plan.operacion, cambiaActual: false, hasta: plan.hasta };
    const asignacion = await tx.asignacionUbicacion.create({ data: { elementoId, ubicacionId, vigenteDesde: fecha,
      vigenteHasta: plan.hasta, fuente: 'LAI_HISTORICO', fuenteId, actorId }, select: { id: true } });
    if (plan.ampliarExistenciaDesde || plan.cambiaActual) await tx.elemento.update({ where: { id: elementoId }, data: {
      ...(plan.ampliarExistenciaDesde ? { vigenteDesde: fecha } : {}), ...(plan.cambiaActual ? { ubicacionActualId: ubicacionId } : {}),
    } });
    // Una fuente histórica revisada puede completar el null migrado; no dejar una alerta obsoleta.
    if (plan.cambiaActual) await tx.alertaCondicion.updateMany({
      where: { clave: `migracion:ubicacion:${elementoId}`, estado: 'ABIERTA' },
      data: { estado: 'RESUELTA', resueltaEn: new Date(), resueltaPor: actorId },
    });
    return { asignacionId: asignacion.id, operacion: plan.operacion, cambiaActual: plan.cambiaActual, hasta: plan.hasta };
  }
}
