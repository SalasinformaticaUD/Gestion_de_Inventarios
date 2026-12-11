import { randomUUID } from 'node:crypto';
import { setTimeout as esperar } from 'node:timers/promises';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../src/prisma/prisma.service';
import { AuditService } from '../../src/platform/audit/audit.service';
import { UbicacionesService } from '../../src/modules/activos/ubicaciones/ubicaciones.service';
import { ElementosService } from '../../src/modules/activos/elementos/elementos.service';
import { LaiService } from '../../src/modules/activos/lai/lai.service';

const postgres = process.env.TEST_DATABASE_URL ? describe : describe.skip;
postgres('Tipo de ubicación: referencias y carreras PostgreSQL', () => {
  let prisma: PrismaService; let service: UbicacionesService; let elementos: ElementosService;
  const admin = { id: 'prueba', administrador: true, permisos: new Set<string>(), aulas: new Set<string>(), bodegas: new Set<string>() };
  beforeAll(async () => {
    const esquema = new URL(process.env.TEST_DATABASE_URL!).searchParams.get('schema');
    if (!esquema?.startsWith('test_activos_')) throw new Error('Use npm run verify:ubicaciones-db-e2e en base exclusiva confirmada.');
    prisma = new PrismaService({ datasourceUrl: process.env.TEST_DATABASE_URL }); await prisma.$connect();
    const audit = new AuditService(prisma); service = new UbicacionesService(prisma, audit); elementos = new ElementosService(prisma, audit);
  });
  afterAll(async () => { await prisma?.$disconnect(); });
  const aula = () => prisma.ubicacion.create({ data: { nombre: randomUUID(), tipo: 'AULA' } });
  const trabajo = (id: string, db: Prisma.TransactionClient = prisma) => db.trabajo.create({ data: {
    tipo: 'LAI_GENERAR', parametros: { solicitud: { aulaId: id } }, autorId: 'prueba', claveIdempotencia: randomUUID(), correlationId: randomUUID(),
  } });
  function puerta() { let abrir!: () => void; const promesa = new Promise<void>((r) => { abrir = r; }); return { abrir, promesa }; }
  async function esperarBloqueo(pid: number) {
    const limite = Date.now() + 2500;
    while (Date.now() < limite) {
      const [fila] = await prisma.$queryRaw<{ bloqueado: boolean }[]>`SELECT cardinality(pg_blocking_pids(${pid}::int)) > 0 AS bloqueado`;
      if (fila?.bloqueado) return;
      await esperar(10);
    }
    throw new Error('No se observó el bloqueo concurrente esperado');
  }
  it('corrige sin uso y permite otra corrección pese a eventos anteriores del catálogo', async () => {
    const u = await aula();
    await service.actualizar(u.id, { tipo: 'LABORATORIO' }, admin);
    expect((await service.actualizar(u.id, { tipo: 'OTRO' }, admin)).tipo).toBe('OTRO');
    expect(await prisma.auditoriaEvento.count({ where: { entidadId: u.id } })).toBe(2);
  });
  it('rechaza asignación actual, pero acepta mismo tipo y renombrado', async () => {
    const u = await aula(); await elementos.crear({ nombre: 'Equipo', ubicacionId: u.id, actorId: 'prueba' });
    await expect(service.actualizar(u.id, { tipo: 'BODEGA' }, admin)).rejects.toMatchObject({ status: 409 });
    expect(await service.actualizar(u.id, { nombre: 'Renombrada', tipo: 'AULA' }, admin)).toMatchObject({ nombre: 'Renombrada', tipo: 'AULA' });
  });
  it('conserva referencias históricas, petición íntegra y LAI de un corte anterior aunque esté vacía', async () => {
    const u = await aula(); const creada = await elementos.crear({ nombre: 'Histórico', ubicacionId: u.id, actorId: 'prueba' });
    const corte = new Date(Date.now() + 1000); const fin = new Date(corte.getTime() + 1000);
    await prisma.asignacionUbicacion.updateMany({ where: { elementoId: creada.id }, data: { vigenteHasta: fin } });
    await prisma.elemento.update({ where: { id: creada.id }, data: { ubicacionActualId: null } });
    const lai = new LaiService(prisma); const anterior = await lai.previsualizar(u.id, corte);
    expect(anterior.filas).toHaveLength(1);
    await expect(service.actualizar(u.id, { nombre: 'No guardar', tipo: 'BODEGA' }, admin)).rejects.toMatchObject({ status: 409 });
    expect(await prisma.ubicacion.findUnique({ where: { id: u.id } })).toMatchObject({ nombre: u.nombre, tipo: 'AULA' });
    expect(await prisma.auditoriaEvento.count({ where: { entidad: 'Ubicacion', entidadId: u.id } })).toBe(0);
    expect(await lai.previsualizar(u.id, corte)).toEqual(anterior);
  });
  it.each(['ABIERTO', 'CERRADO'] as const)('rechaza un destino de movimiento %s aunque no tenga elementos', async (estado) => {
    const u = await aula(); await prisma.movimientoInterno.create({ data: { destinoId: u.id, actorId: 'prueba', estado } });
    await expect(service.actualizar(u.id, { tipo: 'BODEGA' }, admin)).rejects.toMatchObject({ status: 409 });
  });
  it('una solicitud documental pendiente de aula vacía cuenta como uso', async () => {
    const u = await aula(); await trabajo(u.id);
    await expect(service.actualizar(u.id, { tipo: 'BODEGA' }, admin)).rejects.toMatchObject({ status: 409 });
  });
  it('normaliza UUID en referencias JSON y en el identificador del PATCH', async () => {
    const u = await aula(); await trabajo(u.id.toUpperCase());
    await expect(service.actualizar(u.id.toUpperCase(), { tipo: 'BODEGA' }, admin)).rejects.toMatchObject({ status: 409 });
  });
  it('una captura documental con ámbito persistente cuenta como uso sin FK operativa', async () => {
    const u = await aula();
    const t = await prisma.trabajo.create({ data: { tipo: 'DOCUMENTO_GENERAR', parametros: {}, autorId: 'prueba', claveIdempotencia: randomUUID(), correlationId: randomUUID() } });
    await prisma.generacionDocumento.create({ data: { trabajoId: t.id, tipo: 'LAI', instantanea: {}, filtros: {}, elementosIncluidos: [], ambitos: { aulas: [u.id], global: false } } });
    await expect(service.actualizar(u.id, { tipo: 'BODEGA' }, admin)).rejects.toMatchObject({ status: 409 });
  });
  it.each(['fk', 'documento', 'captura'])('si la referencia %s gana, PATCH espera y luego rechaza con datos recién confirmados', async (clase) => {
    const u = await aula(); const creada = puerta(); const liberar = puerta(); const iniciada = puerta(); let pid = 0;
    const escritor = prisma.$transaction(async (tx) => {
      if (clase === 'fk') await tx.movimientoInterno.create({ data: { destinoId: u.id, actorId: 'prueba' } });
      else if (clase === 'documento') await trabajo(u.id, tx);
      else {
        const t = await tx.trabajo.create({ data: { tipo: 'DOCUMENTO_GENERAR', parametros: {}, autorId: 'prueba', claveIdempotencia: randomUUID(), correlationId: randomUUID() } });
        await tx.generacionDocumento.create({ data: { trabajoId: t.id, tipo: 'LAI', instantanea: {}, filtros: {}, elementosIncluidos: [], ambitos: { aulas: [u.id], global: false } } });
      }
      creada.abrir(); await liberar.promesa;
    }, { timeout: 10_000 });
    await creada.promesa;
    const envuelta = { $transaction: (fn: (tx: Prisma.TransactionClient) => Promise<unknown>, opciones: object) => prisma.$transaction(async (tx) => {
      const [fila] = await tx.$queryRaw<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`; pid = fila.pid; iniciada.abrir(); return fn(tx);
    }, { ...opciones, timeout: 10_000 }) } as unknown as PrismaService;
    const cambio = new UbicacionesService(envuelta, new AuditService(prisma)).actualizar(u.id, { tipo: 'BODEGA' }, admin);
    const resultado = cambio.then(() => 'aceptado', (error: { status: number }) => error.status);
    try { await iniciada.promesa; await esperarBloqueo(pid); } finally { liberar.abrir(); }
    await escritor; expect(await resultado).toBe(409);
  });
  it('si PATCH gana, la publicación LAI espera y rechaza el tipo que dejó de ser AULA', async () => {
    const u = await aula(); const actualizada = puerta(); const liberar = puerta(); const iniciada = puerta(); let pid = 0;
    const envuelta = { $transaction: (fn: (tx: Prisma.TransactionClient) => Promise<unknown>, opciones: object) => prisma.$transaction(async (tx) => {
      const resultado = await fn(tx); actualizada.abrir(); await liberar.promesa; return resultado;
    }, { ...opciones, timeout: 10_000 }) } as unknown as PrismaService;
    const cambio = new UbicacionesService(envuelta, new AuditService(prisma)).actualizar(u.id, { tipo: 'BODEGA' }, admin);
    await actualizada.promesa;
    const publicacion = prisma.$transaction(async (tx) => {
      const [fila] = await tx.$queryRaw<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`; pid = fila.pid; iniciada.abrir(); return trabajo(u.id, tx);
    }, { timeout: 10_000 });
    const resultado = publicacion.then(() => 'aceptado', () => 'rechazado');
    try { await iniciada.promesa; await esperarBloqueo(pid); } finally { liberar.abrir(); }
    await cambio; expect(await resultado).toBe('rechazado');
    expect(await prisma.trabajo.count({ where: { parametros: { path: ['solicitud', 'aulaId'], equals: u.id } } })).toBe(0);
  });
});
