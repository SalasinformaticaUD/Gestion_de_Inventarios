import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, TipoArchivo } from '@prisma/client';
import type { LoteSolicitudHistorica, SolicitudesHistoricasApi, TipoSolicitudHistorica } from '../contracts/solicitudes-historicas-api';
import { bloquearElementos } from '../domain/bloquear-elemento';
import { correspondenciaSolicitudVigente, seleccionDatosTecnicos } from '../domain/identidad-tecnica-elemento';
import { conflictosAplicacionHistorica, consultarHechosTemporales, diagnosticarFechaSolicitud } from './diagnostico-temporal-solicitud';

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

@Injectable()
export class SolicitudesHistoricasApiService implements SolicitudesHistoricasApi {
  async prepararAplicacion(id: string, tipo: TipoSolicitudHistorica, actorId: string, transaccion: unknown): Promise<LoteSolicitudHistorica | { aplicada: true }> {
    const tx = transaccion as Prisma.TransactionClient;
    await tx.$queryRaw`SELECT id FROM "Importacion" WHERE id = ${id}::uuid FOR UPDATE`;
    const solicitud = await tx.importacion.findFirst({
      where: { id, fuente: `SOLICITUD_${tipo}_HISTORICA`, autorId: actorId },
      include: { revisionSoporte: true, registros: { orderBy: [{ hoja: 'asc' }, { fila: 'asc' }] } },
    });
    if (!solicitud) throw new NotFoundException({ codigo: 'SOLICITUD_NO_ENCONTRADA' });
    const opciones = solicitud.opciones as Prisma.JsonObject;
    if (solicitud.estado === 'PUBLICADA' && opciones.operacionAplicada === true) return { aplicada: true };
    if (solicitud.estado !== 'PREPROCESADA') throw new ConflictException({ codigo: 'SOLICITUD_NO_APLICABLE' });
    const soporte = solicitud.revisionSoporte;
    if (!soporte || (tipo === 'BAJA' && !soporte.conceptoTecnicoId)) {
      throw new ConflictException({ codigo: 'SOPORTE_HISTORICO_INCOMPLETO' });
    }

    if (!Number.isFinite(soporte.fechaEfectiva.getTime()) || soporte.fechaEfectiva > new Date()) {
      throw new ConflictException({ codigo: 'FECHA_EFECTIVA_INVALIDA' });
    }

    const revision = opciones.revisionResponsables as Prisma.JsonObject | undefined;
    const entrega = typeof revision?.profesorEntregaId === 'string' ? revision.profesorEntregaId : null;
    const recibe = typeof revision?.profesorRecibeId === 'string' ? revision.profesorRecibeId : null;
    if (tipo === 'TRASPASO' && (!entrega || !recibe || entrega === recibe || !uuid.test(entrega) || !uuid.test(recibe))) {
      throw new ConflictException({ codigo: 'RESPONSABLES_VERIFICADOS_REQUERIDOS' });
    }

    const faltantesOrigen = Array.isArray(opciones.faltantes) ? opciones.faltantes : [];
    if (faltantesOrigen.includes('TABLA_REQUIERE_REVISION') || faltantesOrigen.includes('TABLA_BIENES_NO_RECONOCIDA')) {
      throw new ConflictException({ codigo: 'TABLA_ORIGINAL_REQUIERE_REVISION' });
    }

    const filasPendientes = solicitud.registros.filter(f =>
      f.decision !== 'CONFIRMAR' || f.decididoPor !== actorId || f.clasificacion !== 'LISTA' || !f.consolidadoEn || f.errorCodigo,
    );
    if (filasPendientes.length || !solicitud.registros.length) {
      throw new ConflictException({ codigo: 'TODOS_LOS_BIENES_DEBEN_ESTAR_CONSOLIDADOS', registroIds: filasPendientes.map(f => f.id) });
    }
    const valores = solicitud.registros.map(f => f.valoresNormalizados as Prisma.JsonObject);
    const ids = valores.flatMap(v => typeof v.elementoId === 'string' && uuid.test(v.elementoId) ? [v.elementoId] : []);
    if (ids.length !== valores.length || new Set(ids).size !== ids.length) {
      throw new ConflictException({ codigo: 'IDENTIDAD_HISTORICA_INVALIDA' });
    }

    await bloquearElementos(tx, ids);
    const fecha = soporte.fechaEfectiva;
    const hechos = await consultarHechosTemporales(tx, ids, fecha);
    const elementos = await tx.elemento.findMany({
      where: { OR: [{ id: { in: ids } }, { placaNormalizada: { in: valores.flatMap(v => typeof v.placaNormalizada === 'string' ? [v.placaNormalizada] : []) } }] },
      select: { id: true, placaNormalizada: true, ...seleccionDatosTecnicos },
    });
    const hallazgos: LoteSolicitudHistorica['hallazgos'][number][] = [];
    for (const [indice, elementoId] of ids.entries()) {
      const v = valores[indice];
      const elemento = elementos.find(e => e.id === elementoId);
      const historial = hechos.get(elementoId);
      const revisionVinculo = v.revisionVinculo as Prisma.JsonObject | undefined;
      const motivos: string[] = [];
      if (!elemento || !correspondenciaSolicitudVigente(elemento, v.placaNormalizada, revisionVinculo, elementos)) {
        motivos.push('CORRESPONDENCIA_CAMBIO');
      }
      if (tipo === 'BAJA' && v.cantidad !== 1) motivos.push('CANTIDAD_REQUIERE_REVISION');
      const detalle = historial ? diagnosticarFechaSolicitud(historial, fecha, TipoArchivo[tipo], entrega ?? undefined) : null;
      if (!historial) motivos.push('ELEMENTO_NO_ENCONTRADO');
      else motivos.push(...conflictosAplicacionHistorica(historial, fecha, TipoArchivo[tipo], entrega ?? undefined));
      if (motivos.length) hallazgos.push({ elementoId, motivos, detalle });
    }
    return {
      elementoIds: ids, fechaEfectiva: fecha, soporteId: soporte.soporteId, conceptoTecnicoId: soporte.conceptoTecnicoId,
      justificacion: soporte.justificacion, profesorEntregaId: entrega, profesorRecibeId: recibe, hallazgos,
    };
  }

  async marcarAplicada(id: string, tipo: TipoSolicitudHistorica, transaccion: unknown) {
    const tx = transaccion as Prisma.TransactionClient;
    const solicitud = await tx.importacion.findUniqueOrThrow({ where: { id }, select: { opciones: true } });
    await tx.importacion.update({
      where: { id }, data: {
        estado: 'PUBLICADA',
        opciones: { ...solicitud.opciones as Prisma.JsonObject, operacionAplicada: true, operacionId: id, tipoOperacion: tipo },
      },
    });
  }
}
