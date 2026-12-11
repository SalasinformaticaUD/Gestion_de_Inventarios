import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../src/prisma/prisma.service';
import { AuditService } from '../../src/platform/audit/audit.service';
import type { AuditAction } from '../../src/platform/audit/audit.service';
import type { Prisma } from '@prisma/client';
import { BodegaService } from '../../src/modules/modulos-paralelos/bodega.service';
import { EntregasService } from '../../src/modules/modulos-paralelos/entregas.service';
import type { EventosModulosParalelosService } from '../../src/modules/modulos-paralelos/eventos-modulos-paralelos.service';

const conPostgres = process.env.TEST_BODEGA_DB_E2E === '1' ? describe : describe.skip;
conPostgres('Bodega/Entregas: concurrencia con PostgreSQL real', () => {
  jest.setTimeout(30000);
  let prisma: PrismaService; let bodega: BodegaService; let entregas: EntregasService; let categoriaId: string;
  let eventos: { auditar: jest.Mock; notificarBodega: jest.Mock };
  beforeAll(async () => {
    const url = process.env.TEST_DATABASE_URL;
    if (!url || process.env.TEST_DATABASE_CONFIRMED !== 'true' || !/^test_activos_[a-f0-9]+$/.test(new URL(url).searchParams.get('schema') ?? '')) {
      throw new Error('Ejecute npm run verify:bodega-db-e2e con una base exclusiva confirmada.');
    }
    prisma = new PrismaService({ datasourceUrl: url }); await prisma.$connect();
    const audit = new AuditService(prisma);
    eventos = { auditar: jest.fn((tx: Prisma.TransactionClient, actorId: string, accion: AuditAction, entidad: string, entidadId: string, valoresDespues: unknown) =>
      audit.registrar({ actorId, accion, entidad, entidadId, valoresDespues, fuente: 'MODULOS_PARALELOS' }, tx)), notificarBodega: jest.fn().mockResolvedValue(undefined) };
    bodega = new BodegaService(prisma, eventos as unknown as EventosModulosParalelosService);
    entregas = new EntregasService(prisma, eventos as unknown as EventosModulosParalelosService);
  });
  afterAll(async () => { if (prisma) await prisma.$disconnect(); });
  beforeEach(async () => {
    jest.clearAllMocks();
    categoriaId = (await prisma.categoriaBodega.create({ data: { nombre: `concurrencia-${randomUUID()}` } })).id;
  });
  const insumo = () => bodega.crear({ categoriaId, nombre: randomUUID(), presentacion: 'Caja', factorUnidades: 10,
    existenciasCerradas: 10, unidadesSueltas: 0, actorId: 'actor' });
  const entrega = (ids: string[], cantidad: number) => entregas.crear('Receptor de prueba', 'actor', ids.map((insumoId) => ({ insumoId, solicitada: cantidad })));
  const confirmar = (e: Awaited<ReturnType<typeof entrega>>) => entregas.confirmar(e.id, 'actor', e.detalles.map((d) => ({ detalleId: d.id, entregada: d.solicitada })));
  async function coherente(id: string) {
    const actual = await prisma.insumoBodega.findUniqueOrThrow({ where: { id } });
    const movimientos = await prisma.movimientoBodega.findMany({ where: { insumoId: id } });
    expect(actual.saldoNormalizado).toBe(actual.existenciasCerradas * actual.factorUnidades + actual.unidadesSueltas);
    expect(movimientos.reduce((saldo, m) => saldo + m.cerradasDelta * actual.factorUnidades + m.unidadesDelta, 0)).toBe(actual.saldoNormalizado);
    expect(movimientos.every((m) => m.saldoNormalizado >= 0)).toBe(true);
    return actual;
  }
  it('cinco confirmaciones de la misma entrega descuentan y auditan solo una vez', async () => {
    const i = await insumo(); const e = await entrega([i.id], 30);
    const resultados = await Promise.all(Array.from({ length: 5 }, () => confirmar(e)));
    expect(resultados.every((r) => r.estado === 'CONFIRMADA')).toBe(true);
    expect((await coherente(i.id)).saldoNormalizado).toBe(70);
    expect(await prisma.movimientoBodega.count({ where: { insumoId: i.id, tipo: 'ENTREGA' } })).toBe(1);
    expect(await prisma.auditoriaEvento.count({ where: { entidadId: e.id, accion: 'CONFIRM' } })).toBe(1);
    expect(eventos.notificarBodega).toHaveBeenCalledTimes(1);
  });
  it('entregas diferentes sobre el mismo insumo conservan ambos descuentos', async () => {
    const i = await insumo(); const a = await entrega([i.id], 30); const b = await entrega([i.id], 40);
    await Promise.all([confirmar(a), confirmar(b)]);
    expect((await coherente(i.id)).saldoNormalizado).toBe(30);
    expect(await prisma.movimientoBodega.count({ where: { insumoId: i.id, tipo: 'ENTREGA' } })).toBe(2);
  });
  it('dos entregas que exceden juntas el saldo permiten solo una, sin saldo negativo', async () => {
    const i = await insumo(); const a = await entrega([i.id], 80); const b = await entrega([i.id], 80);
    const resultados = await Promise.allSettled([confirmar(a), confirmar(b)]);
    expect(resultados.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(resultados.filter((r) => r.status === 'rejected')).toHaveLength(1);
    expect((await coherente(i.id)).saldoNormalizado).toBe(20);
    expect(await prisma.movimientoBodega.count({ where: { insumoId: i.id, tipo: 'ENTREGA' } })).toBe(1);
  });
  it('lotes con insumos en orden inverso completan sin deadlock', async () => {
    const a = await insumo(); const b = await insumo();
    const uno = await entrega([a.id, b.id], 10); const dos = await entrega([b.id, a.id], 10);
    await Promise.all([confirmar(uno), confirmar(dos)]);
    expect((await coherente(a.id)).saldoNormalizado).toBe(80);
    expect((await coherente(b.id)).saldoNormalizado).toBe(80);
  });
  it('apertura y reabastecimiento simultáneos conservan unidades y deltas de kardex', async () => {
    const i = await insumo();
    await Promise.all([bodega.abrir(i.id, 1, 'actor'), bodega.reabastecer(i.id, 1, 0, 'actor')]);
    expect((await coherente(i.id)).saldoNormalizado).toBe(110);
    expect(await prisma.movimientoBodega.count({ where: { insumoId: i.id } })).toBe(3);
  });
  it('apertura y entrega simultáneas conservan saldo y presentación válidos', async () => {
    const i = await insumo(); const e = await entrega([i.id], 20);
    await Promise.all([bodega.abrir(i.id, 1, 'actor'), confirmar(e)]);
    expect((await coherente(i.id)).saldoNormalizado).toBe(80);
  });
  it('entrega y ajuste absoluto conservan un resultado serial válido y kardex coherente', async () => {
    const i = await insumo(); const e = await entrega([i.id], 20);
    await Promise.all([confirmar(e), bodega.ajustar(i.id, 6, 0, 'Conteo', 'Acta', 'actor')]);
    expect([40, 60]).toContain((await coherente(i.id)).saldoNormalizado);
  });
  it('dos reabastecimientos diferentes se suman sin perder uno', async () => {
    const i = await insumo();
    await Promise.all([bodega.reabastecer(i.id, 1, 0, 'actor'), bodega.reabastecer(i.id, 1, 0, 'actor')]);
    expect((await coherente(i.id)).saldoNormalizado).toBe(120);
  });
  it('fallo de auditoría revierte descuento, detalle, cabecera y kardex', async () => {
    const i = await insumo(); const j = await insumo(); const e = await entrega([i.id, j.id], 20);
    eventos.auditar.mockRejectedValueOnce(new Error('auditoría no disponible'));
    await expect(confirmar(e)).rejects.toThrow('auditoría no disponible');
    expect((await coherente(i.id)).saldoNormalizado).toBe(100);
    expect((await coherente(j.id)).saldoNormalizado).toBe(100);
    const vigente = await prisma.entregaBodega.findUniqueOrThrow({ where: { id: e.id }, include: { detalles: true } });
    expect(vigente.estado).toBe('PENDIENTE');
    expect(vigente.detalles.every((d) => d.entregada === 0 || d.entregada === null)).toBe(true);
    expect(await prisma.movimientoBodega.count({ where: { insumoId: i.id, tipo: 'ENTREGA' } })).toBe(0);
    expect(await prisma.movimientoBodega.count({ where: { insumoId: j.id, tipo: 'ENTREGA' } })).toBe(0);
    expect(eventos.notificarBodega).not.toHaveBeenCalled();
  });
});
