import { BodegaService } from './bodega.service';
import { EntregasService } from './entregas.service';

describe('BodegaService y EntregasService', () => {
  const eventos = { auditar: jest.fn().mockResolvedValue(undefined), notificarBodega: jest.fn().mockResolvedValue(undefined) };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('crea un insumo con 10 cajas de 50 unidades equivalentes a 500 unidades normalizadas', async () => {
    const createInsumo = jest.fn().mockImplementation(({ data }) => Promise.resolve({ id: 'ins-1', ...data }));
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'cat-1' }]),
      categoriaBodega: { findUnique: jest.fn().mockResolvedValue({ id: 'cat-1', nombre: 'Papelería' }) },
      insumoBodega: { create: createInsumo, findFirst: jest.fn().mockResolvedValue(null) },
    };
    const prisma = { $transaction: jest.fn((fn: (client: typeof tx) => unknown) => fn(tx)) };
    const service = new BodegaService(prisma as never, eventos as never);

    const creado = await service.crear({
      categoriaId: 'cat-1',
      nombre: 'Resma o caja de marcadores',
      marca: 'Institucional',
      presentacion: 'Caja x 50 unidades',
      factorUnidades: 50,
      existenciasCerradas: 10,
      unidadesSueltas: 0,
      actorId: 'actor-1',
    });

    expect(creado.saldoNormalizado).toBe(500);
    expect(creado.inventarioInicialNormalizado).toBe(500);
    expect(createInsumo).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        saldoNormalizado: 500,
        inventarioInicialNormalizado: 500,
        kardex: { create: expect.objectContaining({ tipo: 'INVENTARIO_INICIAL', cerradasDelta: 10, unidadesDelta: 0, saldoNormalizado: 500 }) },
      }),
    }));
  });

  it('abrir una caja conserva el total normalizado (9 cerradas + 50 sueltas = 500)', async () => {
    const update = jest.fn().mockImplementation(({ data }) => Promise.resolve({ id: 'ins-1', factorUnidades: 50, saldoNormalizado: 500, ...data }));
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      insumoBodega: {
        findUnique: jest.fn().mockResolvedValue({ id: 'ins-1', existenciasCerradas: 10, unidadesSueltas: 0, factorUnidades: 50, saldoNormalizado: 500 }),
        update,
      },
    };
    const service = new BodegaService({ $transaction: (fn: (c: typeof tx) => unknown) => fn(tx) } as never, eventos as never);

    const resultado = await service.abrir('ins-1', 1, 'actor-1');
    expect(resultado.existenciasCerradas).toBe(9);
    expect(resultado.unidadesSueltas).toBe(50);
    expect(resultado.saldoNormalizado).toBe(500);
  });

  it('dos reabastecimientos sucesivos actualizan correctamente la base porcentual (inventarioInicialNormalizado)', async () => {
    let estado = { id: 'ins-1', existenciasCerradas: 2, unidadesSueltas: 10, factorUnidades: 50, saldoNormalizado: 110, inventarioInicialNormalizado: 500 };
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      insumoBodega: {
        findUnique: jest.fn().mockImplementation(() => Promise.resolve(estado)),
        update: jest.fn().mockImplementation(({ data }) => {
          estado = { ...estado, existenciasCerradas: data.existenciasCerradas, unidadesSueltas: data.unidadesSueltas, saldoNormalizado: data.saldoNormalizado, inventarioInicialNormalizado: data.inventarioInicialNormalizado };
          return Promise.resolve(estado);
        }),
      },
    };
    const service = new BodegaService({ $transaction: (fn: (c: typeof tx) => unknown) => fn(tx) } as never, eventos as never);

    const primero = await service.reabastecer('ins-1', 1, 40, 'actor-1');
    expect(primero.existenciasCerradas).toBe(4);
    expect(primero.unidadesSueltas).toBe(0);
    expect(primero.saldoNormalizado).toBe(200);
    expect(primero.inventarioInicialNormalizado).toBe(200);

    const segundo = await service.reabastecer('ins-1', 2, 15, 'actor-1');
    expect(segundo.existenciasCerradas).toBe(6);
    expect(segundo.unidadesSueltas).toBe(15);
    expect(segundo.saldoNormalizado).toBe(315);
    expect(segundo.inventarioInicialNormalizado).toBe(315);
  });

  it('exige una observación separada al ajustar existencias y audita saldo anterior y nuevo', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      insumoBodega: {
        findUnique: jest.fn().mockResolvedValue({ id: 'i1', existenciasCerradas: 4, unidadesSueltas: 10, factorUnidades: 50, saldoNormalizado: 210 }),
        update: jest.fn().mockImplementation(({ data }) => Promise.resolve({ id: 'i1', ...data })),
      },
    };
    const service = new BodegaService({ $transaction: (fn: (c: typeof tx) => unknown) => fn(tx) } as never, eventos as never);
    await expect(service.ajustar('i1', 1, 0, 'Conteo físico', '', 'actor')).rejects.toMatchObject({ response: { codigo: 'AJUSTE_INVALIDO' } });

    const ajustado = await service.ajustar('i1', 3, 25, 'Conteo físico', 'Diferencia verificada en acta', 'actor');
    expect(ajustado.saldoNormalizado).toBe(175);
    expect(eventos.auditar).toHaveBeenCalledWith(tx, 'actor', 'ADJUST', 'InsumoBodega', 'i1', expect.objectContaining({
      saldoAnterior: 210,
      saldoNuevo: 175,
      motivo: 'Conteo físico',
      observacion: 'Diferencia verificada en acta',
    }));
  });

  it('suma variantes por categoría sin fusionarlas y evita alerta de compra si la categoría conserva >= 70% aunque una marca esté agotada', async () => {
    const insumos = [
      { id: 'v1', categoriaId: 'c1', nombre: 'Marcador negro', marca: 'Marca A', factorUnidades: 10, existenciasCerradas: 0, unidadesSueltas: 0, saldoNormalizado: 0, inventarioInicialNormalizado: 100, categoria: { id: 'c1', nombre: 'Papelería' } },
      { id: 'v2', categoriaId: 'c1', nombre: 'Marcador negro', marca: 'Marca B', factorUnidades: 10, existenciasCerradas: 15, unidadesSueltas: 0, saldoNormalizado: 150, inventarioInicialNormalizado: 100, categoria: { id: 'c1', nombre: 'Papelería' } },
    ];
    const prisma = {
      insumoBodega: { findMany: jest.fn().mockResolvedValue(insumos) },
      categoriaBodega: { findMany: jest.fn().mockResolvedValue([{ id: 'c1', nombre: 'Papelería', insumos }]) },
    };
    const service = new BodegaService(prisma as never, eventos as never);

    const variantes = await service.listar(undefined, 'c1');
    expect(variantes).toHaveLength(2);
    expect(variantes[0]).toMatchObject({ id: 'v1', marca: 'Marca A', nivel: 'AGOTADO', porcentaje: 0 });
    expect(variantes[1]).toMatchObject({ id: 'v2', marca: 'Marca B', nivel: 'DISPONIBLE', porcentaje: 150 });

    const alertas = await service.alertasCategoria();
    expect(alertas).toEqual([
      expect.objectContaining({
        categoriaId: 'c1',
        saldoNormalizado: 150,
        inventarioInicialNormalizado: 200,
        porcentaje: 75,
        nivel: 'DISPONIBLE',
        recomendacion: 'SIN_REPOSICION',
      }),
    ]);
  });

  it('evalúa los límites exactos de 70%, 30%, >0% y 0% y reconstruye el saldo desde el kardex', async () => {
    const casos: Record<string, { saldo: number; base: number }> = {
      disponible70: { saldo: 70, base: 100 },
      bajo69: { saldo: 69, base: 100 },
      bajo30: { saldo: 30, base: 100 },
      critico29: { saldo: 29, base: 100 },
      agotado0: { saldo: 0, base: 100 },
    };
    const movimientosKardex = [
      { tipo: 'INVENTARIO_INICIAL', cerradasDelta: 10, unidadesDelta: 0, saldoNormalizado: 500 },
      { tipo: 'APERTURA', cerradasDelta: -1, unidadesDelta: 50, saldoNormalizado: 500 },
      { tipo: 'ENTREGA', cerradasDelta: 0, unidadesDelta: -20, saldoNormalizado: 480 },
    ];
    const prisma = {
      insumoBodega: {
        findUnique: jest.fn().mockImplementation(({ where: { id } }: { where: { id: string } }) => {
          const c = casos[id] ?? { saldo: 480, base: 500 };
          return Promise.resolve({ id, factorUnidades: 50, saldoNormalizado: c.saldo, inventarioInicialNormalizado: c.base, categoria: { id: 'c1', nombre: 'Papelería' } });
        }),
      },
      movimientoBodega: { findMany: jest.fn().mockResolvedValue(movimientosKardex) },
    };
    const service = new BodegaService(prisma as never, eventos as never);

    await expect(service.nivel('disponible70')).resolves.toMatchObject({ porcentaje: 70, nivel: 'DISPONIBLE' });
    await expect(service.nivel('bajo69')).resolves.toMatchObject({ porcentaje: 69, nivel: 'BAJO' });
    await expect(service.nivel('bajo30')).resolves.toMatchObject({ porcentaje: 30, nivel: 'BAJO' });
    await expect(service.nivel('critico29')).resolves.toMatchObject({ porcentaje: 29, nivel: 'CRITICO' });
    await expect(service.nivel('agotado0')).resolves.toMatchObject({ porcentaje: 0, nivel: 'AGOTADO' });

    const kardex = await service.kardex('ins-kardex');
    const reconstruido = kardex.reduce((acc, mov) => acc + mov.cerradasDelta * 50 + mov.unidadesDelta, 0);
    expect(reconstruido).toBe(480);
    expect(kardex[kardex.length - 1]?.saldoNormalizado).toBe(480);
  });

  it('procesa receptor Cosmos y externo, entrega parcial con novedad, rechaza saldo insuficiente sin descontar y es idempotente al repetir confirmación', async () => {
    const createEntrega = jest.fn().mockImplementation(({ data }) => Promise.resolve({ id: 'ent-1', estado: 'PENDIENTE', ...data, detalles: [{ id: 'det-1', insumoId: 'ins-1', solicitada: 15 }] }));
    let estadoEntrega = 'PENDIENTE';
    const updateInsumo = jest.fn().mockResolvedValue({});
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      entregaBodega: {
        create: createEntrega,
        findUnique: jest.fn().mockImplementation(() => Promise.resolve({
          id: 'ent-1',
          estado: estadoEntrega,
          detalles: [{ id: 'det-1', insumoId: 'ins-1', solicitada: 15, insumo: { id: 'ins-1', factorUnidades: 10, existenciasCerradas: 2, unidadesSueltas: 0, saldoNormalizado: 20 } }],
        })),
        update: jest.fn().mockImplementation(({ data }) => {
          estadoEntrega = data.estado;
          return Promise.resolve({ id: 'ent-1', estado: estadoEntrega });
        }),
      },
      insumoBodega: { update: updateInsumo },
      entregaBodegaDetalle: { update: jest.fn().mockResolvedValue({}) },
    };
    const entregas = new EntregasService({ $transaction: (fn: (c: typeof tx) => unknown) => fn(tx) } as never, eventos as never);

    const aExterno = await entregas.crear('Juan Pérez (Externo)', 'actor-1', [{ insumoId: 'ins-1', solicitada: 15 }], { identificacion: 'CC-100', dependencia: 'Laboratorio', contacto: '3001234567' });
    expect(aExterno.receptorNombre).toBe('Juan Pérez (Externo)');
    expect(aExterno.receptorIdentificacion).toBe('CC-100');

    // Entrega parcial sin observación -> rechazada sin descontar
    await expect(entregas.confirmar('ent-1', 'actor-1', [{ detalleId: 'det-1', entregada: 12 }])).rejects.toMatchObject({ response: { codigo: 'CANTIDAD_ENTREGA_INVALIDA' } });
    expect(updateInsumo).not.toHaveBeenCalled();

    // Saldo insuficiente (pide entregar más del saldo o de lo solicitado) -> rechazada sin descontar
    await expect(entregas.confirmar('ent-1', 'actor-1', [{ detalleId: 'det-1', entregada: 25 }])).rejects.toMatchObject({ response: { codigo: 'CANTIDAD_ENTREGA_INVALIDA' } });
    expect(updateInsumo).not.toHaveBeenCalled();

    // Entrega parcial con observación -> descuenta solo 12 (queda saldo 8 = 0 cerradas + 8 sueltas) y estado CON_NOVEDAD
    const confirmada = await entregas.confirmar('ent-1', 'actor-1', [{ detalleId: 'det-1', entregada: 12, observacion: 'Se entregaron 12 unidades por disponibilidad en mostrador' }]);
    expect(confirmada.estado).toBe('CON_NOVEDAD');
    expect(updateInsumo).toHaveBeenCalledTimes(1);
    expect(updateInsumo).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ existenciasCerradas: 0, unidadesSueltas: 8, saldoNormalizado: 8 }),
    }));
    expect(eventos.notificarBodega).toHaveBeenCalledTimes(1);

    // Confirmación repetida -> idempotente, no vuelve a descontar ni notificar
    const repetida = await entregas.confirmar('ent-1', 'actor-1', [{ detalleId: 'det-1', entregada: 12, observacion: 'Reintento' }]);
    expect(repetida.estado).toBe('CON_NOVEDAD');
    expect(updateInsumo).toHaveBeenCalledTimes(1);
  });
});
