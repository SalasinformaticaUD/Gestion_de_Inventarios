import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { AlertasService } from '../../src/platform/alertas/alertas.service';
import { PrismaService } from '../../src/prisma/prisma.service';

const describeConPostgres = process.env.TEST_DATABASE_URL ? describe : describe.skip;

describeConPostgres('Alertas comunes en PostgreSQL', () => {
  let prisma: PrismaClient;
  let service: AlertasService;

  beforeAll(async () => {
    prisma = new PrismaClient({ datasourceUrl: process.env.TEST_DATABASE_URL });
    await prisma.$connect();
    service = new AlertasService(prisma as PrismaService);
  });
  afterAll(async () => { await prisma.$disconnect(); });

  it('publica idempotente, resuelve y conserva la condición', async () => {
    const clave = `prueba:${randomUUID()}`;
    const entrada = { clave, tipo: 'STOCK_BAJO', severidad: 'ALTA', recursoTipo: 'Insumo', recursoId: 'i1', ambito: 'BODEGA' };
    const primera = await service.publicar(entrada);
    expect((await service.publicar(entrada)).id).toBe(primera.id);
    expect((await service.listar({ estado: 'ABIERTA', tipo: 'STOCK_BAJO', ambito: 'BODEGA' })).some((item) => item.id === primera.id)).toBe(true);
    await service.resolver(clave, 'actor-prueba');
    await service.resolver(clave, 'actor-prueba');
    expect(await prisma.alertaCondicion.findUnique({ where: { clave } })).toMatchObject({ estado: 'RESUELTA', resueltaPor: 'actor-prueba' });
  });
});
