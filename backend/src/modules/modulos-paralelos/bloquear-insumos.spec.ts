import type { Prisma } from '@prisma/client';
import { bloquearInsumos } from './bloquear-insumos';
import { EntregasService } from './entregas.service';
import { BodegaService } from './bodega.service';

describe('Bloqueos de existencias', () => {
  it('normaliza, deduplica y bloquea el conjunto en orden fijo', async () => {
    const $queryRaw = jest.fn().mockResolvedValue([]);
    await bloquearInsumos({ $queryRaw } as unknown as Prisma.TransactionClient, ['B', 'a', 'A']);
    expect($queryRaw.mock.calls.map((llamada) => llamada[1])).toEqual(['a', 'b']);
  });
  it('no consulta para un conjunto vacío', async () => {
    const $queryRaw = jest.fn();
    await bloquearInsumos({ $queryRaw } as unknown as Prisma.TransactionClient, []);
    expect($queryRaw).not.toHaveBeenCalled();
  });
  it.each(['abrir', 'reabastecer', 'ajustar'] as const)('%s bloquea antes de leer existencias', async (operacion) => {
    const orden: string[] = [];
    const tx = { $queryRaw: jest.fn(async () => { orden.push('bloqueo'); }),
      insumoBodega: { findUnique: jest.fn(async () => { orden.push('lectura'); return { id: 'insumo', factorUnidades: 10, existenciasCerradas: 10, unidadesSueltas: 0, saldoNormalizado: 100 }; }),
        update: jest.fn(async () => { orden.push('escritura'); return { saldoNormalizado: 100 }; }) } };
    const $transaction = jest.fn(async (op, _opciones?: unknown) => op(tx));
    const servicio = new BodegaService({ $transaction } as never, { auditar: jest.fn() } as never);
    if (operacion === 'abrir') await servicio.abrir('insumo', 1, 'actor');
    else if (operacion === 'reabastecer') await servicio.reabastecer('insumo', 1, 0, 'actor');
    else await servicio.ajustar('insumo', 5, 0, 'conteo', 'acta', 'actor');
    expect(orden).toEqual(['bloqueo', 'lectura', 'escritura']);
    expect($transaction.mock.calls[0][1]).toEqual({ isolationLevel: 'ReadCommitted' });
  });
  it('confirma con existencias releídas después de bloquear todo el lote', async () => {
    const llamadas: string[] = [];
    const detalle = { id: 'detalle', insumoId: 'insumo', solicitada: 10, insumo: { factorUnidades: 10, existenciasCerradas: 2, unidadesSueltas: 0, saldoNormalizado: 20 } };
    const tx = { $queryRaw: jest.fn(async (_sql, id: string) => { llamadas.push(`bloquear:${id}`); }),
      entregaBodega: { findUnique: jest.fn().mockImplementationOnce(async () => { llamadas.push('lectura previa'); return { estado: 'PENDIENTE', detalles: [detalle] }; })
        .mockImplementationOnce(async () => { llamadas.push('lectura vigente'); return { estado: 'PENDIENTE', detalles: [{ ...detalle, insumo: { ...detalle.insumo, saldoNormalizado: 5 } }] }; }),
        update: jest.fn() }, insumoBodega: { update: jest.fn() } };
    const servicio = new EntregasService({ $transaction: (op: (t: typeof tx) => unknown) => op(tx) } as never, {} as never);
    await expect(servicio.confirmar('entrega', 'actor', [{ detalleId: 'detalle', entregada: 10 }])).rejects.toThrow();
    expect(llamadas).toEqual(['bloquear:entrega', 'lectura previa', 'bloquear:insumo', 'lectura vigente']);
    expect(tx.insumoBodega.update).not.toHaveBeenCalled();
  });
  it('una cabecera confirmada no descuenta ni audita ni notifica otra vez', async () => {
    const tx = { $queryRaw: jest.fn().mockResolvedValue([]), entregaBodega: { findUnique: jest.fn().mockResolvedValue({ estado: 'CONFIRMADA', detalles: [] }) } };
    const eventos = { auditar: jest.fn(), notificarBodega: jest.fn() };
    await new EntregasService({ $transaction: (op: (t: typeof tx) => unknown) => op(tx) } as never, eventos as never).confirmar('entrega', 'actor', []);
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
    expect(eventos.auditar).not.toHaveBeenCalled(); expect(eventos.notificarBodega).not.toHaveBeenCalled();
  });
});
