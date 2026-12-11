import { randomUUID } from 'node:crypto';
import { ForbiddenException } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { NotificacionesService } from '../../src/platform/notificaciones/notificaciones.service';
import { PrismaService } from '../../src/prisma/prisma.service';

const describeConPostgres = process.env.TEST_DATABASE_URL ? describe : describe.skip;

describeConPostgres('Notificaciones persistentes en PostgreSQL', () => {
  let prisma: PrismaClient;
  let service: NotificacionesService;

  beforeAll(async () => {
    prisma = new PrismaClient({ datasourceUrl: process.env.TEST_DATABASE_URL });
    await prisma.$connect();
    service = new NotificacionesService(prisma as PrismaService);
  });
  afterAll(async () => { await prisma.$disconnect(); });

  it('deduplica eventos, mantiene lectura por usuario y conserva historial', async () => {
    const eventoClave = randomUUID();
    const entrada = { eventoClave, tipo: 'MOVIMIENTO', enlace: '/inventarios/movimientos/1', audiencia: 'aula:1' };
    const primera = await service.publicar(entrada);
    const repetida = await service.publicar(entrada);
    expect(repetida.id).toBe(primera.id);
    const directa = await service.publicar({ ...entrada, audiencia: undefined, destinatarioId: 'usuario-1' });
    expect(directa.id).not.toBe(primera.id);
    expect(await service.listar('usuario-1', ['aula:1'], false)).toHaveLength(2);
    await expect(service.marcarLeida(primera.id, 'usuario-2')).rejects.toBeInstanceOf(ForbiddenException);
    await service.marcarLeida(primera.id, 'usuario-1', ['aula:1']);
    await service.marcarLeida(primera.id, 'usuario-1', ['aula:1']);
    expect(await service.listar('usuario-1', ['aula:1'], true)).toHaveLength(1);
    expect(await service.listar('usuario-2', ['aula:1'], false)).toHaveLength(1);
    expect(await service.marcarTodasLeidas('usuario-1', ['aula:1'])).toBe(1);
    expect(await service.listar('usuario-1', ['aula:1'], false)).toHaveLength(0);
    expect(await prisma.notificacion.count({ where: { id: { in: [primera.id, directa.id] } } })).toBe(2);
  });
});
