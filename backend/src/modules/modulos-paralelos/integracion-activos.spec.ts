import type { PrismaService } from '../../prisma/prisma.service';
import type { ActivosApi } from '../activos/contracts/activos-api';
import { BajasService } from './bajas.service';
import { MovimientosInternosService } from './movimientos-internos.service';
import { TraspasosResponsabilidadService } from './traspasos-responsabilidad.service';

function prismaCon(tx: object): PrismaService {
  return { ...tx, $transaction: jest.fn((operacion: (cliente: object) => unknown) => operacion(tx)) } as unknown as PrismaService;
}

const eventos = { auditar: jest.fn().mockResolvedValue(undefined), novedadMovimiento: jest.fn().mockResolvedValue(undefined), resolverNovedadMovimiento: jest.fn().mockResolvedValue(undefined), notificarMovimiento: jest.fn().mockResolvedValue(undefined) };
const autorizacion = { exigirActor: jest.fn(), exigirAulas: jest.fn() };

describe('Integración de módulos paralelos con ActivosApi', () => {
  it('conserva el detalle de movimiento sin acceder a la relación Prisma de Elemento', async () => {
    const findFirst = jest.fn().mockResolvedValue({
      id: 'm1', destinoId: 'u2', detalles: [
        { id: 'd1', elementoId: 'e1', origenId: 'u1', ubicacionFinalId: null },
      ],
    });
    const resumenPorIds = jest.fn().mockResolvedValue([{ id: 'e1', nombre: 'Equipo', placa: null }]);
    const service = new MovimientosInternosService(prismaCon({ movimientoInterno: { findFirst } }),
      { resumenPorIds, ubicacionesPorIds: jest.fn().mockResolvedValue([{ id: 'u1' }, { id: 'u2', nombre: 'Destino' }]) } as unknown as ActivosApi, eventos as never, autorizacion as never);
    const detalle = await service.detalle('m1');
    expect(findFirst).toHaveBeenCalledWith({ where: { id: 'm1' }, include: {
      detalles: { where: undefined },
    } });
    expect(resumenPorIds).toHaveBeenCalledWith(['e1'], expect.anything(), false);
    expect(detalle.detalles).toEqual([{
      id: 'd1', elementoId: 'e1', origenId: 'u1', ubicacionFinalId: null, origen: { id: 'u1' }, ubicacionFinal: null,
      elemento: { id: 'e1', nombre: 'Equipo', placa: null },
    }]);
  });
  it('conserva el detalle y el formato de traspaso sin incluir la relación Prisma de Elemento', async () => {
    const traspaso = {
      id: 't1', estado: 'SOLICITADO', evidenciaFirmadaId: null, documentoGeneradoEn: null,
      profesorEntregaId: 'p1', profesorRecibeId: 'p2',
      detalles: [{ id: 'd1', elementoId: 'e1', responsableAnteriorId: 'p1' }],
    };
    const findUnique = jest.fn().mockResolvedValue(traspaso);
    const update = jest.fn().mockResolvedValue({});
    const resumenPorIds = jest.fn().mockResolvedValue([{
      id: 'e1', nombre: 'Computador', placa: 'PL-1', ubicacionActualId: 'aula-1',
    }]);
    const service = new TraspasosResponsabilidadService(prismaCon({
      $queryRaw: jest.fn().mockResolvedValue([{ id: 't1' }]),
      traspasoResponsabilidad: { findUnique, findUniqueOrThrow: jest.fn().mockResolvedValue(traspaso), update },
    }), { resumenPorIds, profesoresPorIds: jest.fn().mockResolvedValue([{ id: 'p1' }, { id: 'p2' }]) } as unknown as ActivosApi, eventos as never);
    const detalle = await service.detalle('t1');
    expect(findUnique).toHaveBeenCalledWith({ where: { id: 't1' }, include: {
      evidenciaFirmada: true, detalles: true,
    } });
    expect(detalle.detalles[0].elemento).toEqual({ id: 'e1', nombre: 'Computador', placa: 'PL-1', ubicacionActualId: 'aula-1' });
    const documento = await service.generarDocumento('t1');
    expect(documento.elementos).toEqual([{ id: 'e1', nombre: 'Computador', placa: 'PL-1', ubicacionActualId: 'aula-1' }]);
    expect(resumenPorIds).toHaveBeenCalledWith(['e1'], expect.anything(), false);
  });
  it('aplica la baja de todos los elementos con el mismo cliente transaccional', async () => {
    const tx = {
      baja: {
        findUnique: jest.fn().mockResolvedValue({ estado: 'EVIDENCIA_CARGADA', evidenciaId: 'archivo', detalles: [{ elementoId: 'e1' }, { elementoId: 'e2' }] }),
        update: jest.fn().mockResolvedValue({ estado: 'APLICADA' }),
      },
    };
    const cambiarVigencia = jest.fn().mockResolvedValue({});
    const resumenPorIds = jest.fn().mockResolvedValue([{ id: 'e1', estadoAdministrativo: 'VIGENTE' }, { id: 'e2', estadoAdministrativo: 'VIGENTE' }]);
    await new BajasService(prismaCon(tx), { cambiarVigencia, resumenPorIds } as unknown as ActivosApi, eventos as never).aplicar('b1', 'actor');
    expect(resumenPorIds).toHaveBeenCalledWith(['e1', 'e2'], tx);
    expect(cambiarVigencia.mock.calls).toEqual([
      ['e1', false, 'b1', 'actor', tx], ['e2', false, 'b1', 'actor', tx],
    ]);
    expect(tx.baja.update).toHaveBeenCalledWith({ where: { id: 'b1' }, data: {
      estado: 'APLICADA', aplicadoEn: expect.any(Date),
    } });
  });

  it('entrega al Núcleo la fecha firmada y el responsable de origen del traspaso', async () => {
    const fecha = new Date('2026-10-20T12:00:00Z');
    const tx = {
      traspasoResponsabilidad: {
        findUnique: jest.fn().mockResolvedValue({
          estado: 'EVIDENCIA_CARGADA', evidenciaFirmadaId: 'archivo', fechaEfectivaFirmada: fecha,
          profesorEntregaId: 'p1', profesorRecibeId: 'p2', detalles: [{ elementoId: 'e1' }],
        }),
        update: jest.fn().mockResolvedValue({ estado: 'APLICADO' }),
      },
    };
    const cambiarResponsabilidad = jest.fn().mockResolvedValue({});
    const detallesPorIds = jest.fn().mockResolvedValue([{ id: 'e1', estadoAdministrativo: 'VIGENTE', responsableActual: { id: 'p1' } }]);
    await new TraspasosResponsabilidadService(prismaCon(tx), { cambiarResponsabilidad, detallesPorIds } as unknown as ActivosApi, eventos as never).aplicar('t1', 'actor');
    expect(detallesPorIds).toHaveBeenCalledWith(['e1'], tx);
    expect(cambiarResponsabilidad).toHaveBeenCalledWith(expect.objectContaining({
      elementoId: 'e1', profesorResponsableAnteriorId: 'p1', profesorResponsableDestinoId: 'p2',
      estadoResponsabilidad: 'CONFIRMADO', fuente: 'TRASPASO', fuenteId: 't1',
      actorId: 'actor', fechaEfectiva: fecha,
    }), tx);
  });

  it('confirma un movimiento a través del Núcleo antes de cerrar el movimiento', async () => {
    const tx = {
      movimientoInternoDetalle: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'd1', elementoId: 'e1', origenId: 'u1', estado: 'EN_TRANSITO', movimiento: { destinoId: 'u2' },
        }),
        update: jest.fn().mockResolvedValue({ id: 'd1', estado: 'CONFIRMADO' }),
        count: jest.fn().mockResolvedValue(0),
      },
      movimientoInterno: { update: jest.fn().mockResolvedValue({ estado: 'CERRADO' }) },
    };
    const cambiarUbicacion = jest.fn().mockResolvedValue({});
    await new MovimientosInternosService(prismaCon(tx), { cambiarUbicacion } as unknown as ActivosApi, eventos as never, autorizacion as never)
      .confirmar('m1', { detalleId: 'd1', actorId: 'actor', recibido: true });
    expect(cambiarUbicacion).toHaveBeenCalledWith({
      elementoId: 'e1', ubicacionDestinoId: 'u2', ubicacionOrigenEsperadaId: 'u1', fuente: 'MOVIMIENTO_INTERNO',
      fuenteId: 'm1', actorId: 'actor',
    }, tx);
    expect(tx.movimientoInterno.update).toHaveBeenCalled();
  });

  it('revierte el lote completo de un traspaso si algún elemento cambió de responsable o dejó de estar vigente, y evita doble aplicación', async () => {
    const fecha = new Date('2026-10-20T12:00:00Z');
    const tx = {
      traspasoResponsabilidad: {
        findUnique: jest.fn()
          .mockResolvedValueOnce({
            estado: 'EVIDENCIA_CARGADA', evidenciaFirmadaId: 'archivo', fechaEfectivaFirmada: fecha,
            profesorEntregaId: 'p1', profesorRecibeId: 'p2', detalles: [{ elementoId: 'e1' }, { elementoId: 'e2' }],
          })
          .mockResolvedValueOnce({
            estado: 'APLICADO', evidenciaFirmadaId: 'archivo', fechaEfectivaFirmada: fecha,
            profesorEntregaId: 'p1', profesorRecibeId: 'p2', detalles: [{ elementoId: 'e1' }, { elementoId: 'e2' }],
          }),
        update: jest.fn().mockResolvedValue({ estado: 'APLICADO' }),
      },
      archivoAlmacenado: { findFirst: jest.fn().mockResolvedValue({ id: 'archivo' }) },
    };
    const cambiarResponsabilidad = jest.fn().mockResolvedValue({});
    const detallesPorIds = jest.fn().mockResolvedValue([
      { id: 'e1', estadoAdministrativo: 'VIGENTE', responsableActual: { id: 'p1' } },
      { id: 'e2', estadoAdministrativo: 'VIGENTE', responsableActual: { id: 'otro-profesor' } },
    ]);
    const service = new TraspasosResponsabilidadService(prismaCon(tx), { cambiarResponsabilidad, detallesPorIds } as unknown as ActivosApi, eventos as never);

    await expect(service.aplicar('t1', 'actor')).rejects.toMatchObject({ response: { codigo: 'ELEMENTO_NO_APLICABLE' } });
    expect(cambiarResponsabilidad).not.toHaveBeenCalled();

    // Segunda llamada cuando ya está APLICADO es idempotente
    const repetido = await service.aplicar('t1', 'actor');
    expect(repetido.estado).toBe('APLICADO');
    expect(cambiarResponsabilidad).not.toHaveBeenCalled();
  });

  it('genera el formato de baja con campos faltantes vacíos y rechaza aplicar el lote si un elemento no es aplicable', async () => {
    const prisma = {
      baja: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'b1', estado: 'SOLICITADA', motivo: 'Obsolescencia', observacion: null, evidenciaId: null, documentoGeneradoEn: null,
          evidencia: null,
          detalles: [{ elementoId: 'e1' }],
        }),
        update: jest.fn().mockResolvedValue({ id: 'b1', estado: 'DOCUMENTO_GENERADO' }),
      },
      $transaction: jest.fn((op: (client: unknown) => unknown) => op({
        $queryRaw: jest.fn().mockResolvedValue([{ id: 'b1' }]),
        baja: {
          findUniqueOrThrow: jest.fn().mockResolvedValue({ estado: 'SOLICITADA', evidenciaId: null, documentoGeneradoEn: null }),
          findUnique: jest.fn().mockResolvedValue({
            id: 'b1', estado: 'EVIDENCIA_CARGADA', motivo: 'Obsolescencia', evidenciaId: 'ev-1',
            detalles: [{ elementoId: 'e1' }, { elementoId: 'e2' }],
          }),
          update: jest.fn(),
        },
      })),
    };
    const cambiarVigencia = jest.fn();
    const resumenPorIds = jest.fn().mockImplementation(async (ids: string[]) => ids.length === 1
      ? [{ id: 'e1', nombre: 'Video beam Epson', placa: null, estadoAdministrativo: 'VIGENTE' }]
      : [{ id: 'e1', estadoAdministrativo: 'VIGENTE' }, { id: 'e2', estadoAdministrativo: 'BAJA' }]);
    const service = new BajasService(prisma as unknown as PrismaService, { cambiarVigencia, resumenPorIds } as unknown as ActivosApi, eventos as never);

    const formato = await service.generarDocumento('b1');
    expect(prisma.baja.findUnique).toHaveBeenCalledWith({ where: { id: 'b1' }, include: { evidencia: true, detalles: true } });
    expect(resumenPorIds).toHaveBeenCalledWith(['e1']);
    expect(formato.observacion).toBe('');
    expect(formato.elementos).toEqual([{ id: 'e1', nombre: 'Video beam Epson', placa: '' }]);

    await expect(service.aplicar('b1', 'actor')).rejects.toMatchObject({ response: { codigo: 'ELEMENTO_NO_APLICABLE' } });
    expect(cambiarVigencia).not.toHaveBeenCalled();
  });
});
