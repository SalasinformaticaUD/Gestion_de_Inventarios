import { randomUUID } from 'node:crypto';
import { BadRequestException } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { JobsService } from '../../src/platform/jobs/jobs.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { correlationContext } from '../../src/platform/correlation.middleware';
import { JobsWorker } from '../../src/platform/jobs/jobs.worker';

const describeConPostgres = process.env.TEST_DATABASE_URL ? describe : describe.skip;

describeConPostgres('Trabajos persistentes en PostgreSQL', () => {
  let prisma: PrismaClient;
  let jobs: JobsService;
  beforeAll(async () => {
    prisma = new PrismaClient({ datasourceUrl: process.env.TEST_DATABASE_URL });
    await prisma.$connect();
    jobs = new JobsService(prisma as PrismaService);
  });
  afterAll(async () => { await prisma.$disconnect(); });

  it('deduplica, reclama una vez, reintenta y conserva progreso y autor', async () => {
    const tipo = `PRUEBA_${randomUUID()}`;
    const entrada = { tipo, parametros: { lote: 1 }, autorId: 'usuario-1', claveIdempotencia: randomUUID(), maxIntentos: 2 };
    const primero = await jobs.encolar(entrada);
    expect((await jobs.encolar(entrada)).id).toBe(primero.id);
    expect((await jobs.listarPropios('usuario-2'))).toHaveLength(0);
    const reclamado = await jobs.reclamar([tipo]);
    expect(reclamado?.id).toBe(primero.id);
    expect(reclamado?.intentos).toBe(1);
    expect(await jobs.reclamar([tipo])).toBeNull();
    await jobs.progreso(reclamado!.id, reclamado!.leaseToken!, 50);
    await jobs.fallar(reclamado!);
    expect((await prisma.trabajo.findUniqueOrThrow({ where: { id: primero.id } })).estado).toBe('PENDIENTE');
    const segundo = await jobs.reclamar([tipo]);
    expect(segundo?.intentos).toBe(2);
    await jobs.completar(segundo!);
    const final = await prisma.trabajo.findUniqueOrThrow({ where: { id: primero.id } });
    expect(final.estado).toBe('COMPLETADO');
    expect(final.progreso).toBe(100);
    expect(final.intentos).toBe(2);
    expect(final.terminadoEn).not.toBeNull();
  });

  it('recupera un lease vencido sin duplicar el trabajo', async () => {
    const tipo = `PRUEBA_${randomUUID()}`;
    const creado = await jobs.encolar({ tipo, parametros: {}, autorId: 'usuario-1', claveIdempotencia: randomUUID() });
    const primero = await jobs.reclamar([tipo]);
    await prisma.trabajo.update({ where: { id: creado.id }, data: { leaseHasta: new Date(0) } });
    const segundo = await jobs.reclamar([tipo]);
    expect(segundo?.id).toBe(creado.id);
    expect(segundo?.intentos).toBe(2);
    expect(segundo?.leaseToken).not.toBe(primero?.leaseToken);
    await jobs.completar(primero!);
    expect((await prisma.trabajo.findUniqueOrThrow({ where: { id: creado.id } })).estado).toBe('PROCESANDO');
    await jobs.fallar(segundo!);
    expect((await prisma.trabajo.findUniqueOrThrow({ where: { id: creado.id } })).estado).toBe('PENDIENTE');
  });

  it('cancela sólo trabajo pendiente propio y rechaza parámetros sensibles', async () => {
    const tipo = `PRUEBA_${randomUUID()}`;
    const creado = await jobs.encolar({ tipo, parametros: {}, autorId: 'usuario-1', claveIdempotencia: randomUUID() });
    expect(await jobs.cancelarPendiente(creado.id, 'usuario-2')).toBe(false);
    expect(await jobs.cancelarPendiente(creado.id, 'usuario-1')).toBe(true);
    expect(await jobs.reclamar([tipo])).toBeNull();
    await expect(jobs.encolar({ tipo, parametros: { token: 'secreto' }, autorId: 'usuario-1', claveIdempotencia: randomUUID() })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('propaga la correlación HTTP al trabajo y genera otra fuera de una solicitud', async () => {
    const correlationId = randomUUID();
    const tipo = `PRUEBA_${randomUUID()}`;
    const creado = await correlationContext.run({ id: correlationId }, () => jobs.encolar({
      tipo, parametros: {}, autorId: 'usuario-1', claveIdempotencia: randomUUID(),
    }));
    expect(creado.correlationId).toBe(correlationId);
    const automatico = await jobs.encolar({ tipo, parametros: {}, autorId: 'usuario-1', claveIdempotencia: randomUUID() });
    expect(automatico.correlationId).toMatch(/^[0-9a-f-]{36}$/);
    expect(automatico.correlationId).not.toBe(correlationId);
  });

  it('ejecuta un manejador en segundo plano y persiste progreso y resultado', async () => {
    const tipo = `PRUEBA_${randomUUID()}`;
    const creado = await jobs.encolar({ tipo, parametros: {}, autorId: 'usuario-1', claveIdempotencia: randomUUID() });
    const worker = new JobsWorker(jobs);
    worker.registrar(tipo, async (_trabajo, contexto) => {
      expect(contexto.signal.aborted).toBe(false);
      await contexto.progreso(70);
    });
    expect(await worker.ejecutarUnaVez()).toBe(true);
    await worker.onModuleDestroy();
    const terminado = await prisma.trabajo.findUniqueOrThrow({ where: { id: creado.id } });
    expect(terminado.estado).toBe('COMPLETADO');
    expect(terminado.progreso).toBe(100);
    expect(await worker.ejecutarUnaVez()).toBe(false);
  });
});
