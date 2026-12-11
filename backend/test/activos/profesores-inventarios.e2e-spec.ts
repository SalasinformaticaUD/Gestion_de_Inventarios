import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/configure-app';
import { PrismaService } from '../../src/prisma/prisma.service';

describe('Profesores e inventarios oficiales', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const prisma = {
      profesorResponsable: {
        findMany: async () => [{ id: 'profesor-1', nombre: 'Ada Lovelace' }],
        create: async () => ({ id: 'profesor-1', nombre: 'Ada Lovelace' }),
        findUnique: async () => ({ id: 'profesor-1', nombre: 'Ada Lovelace' }),
      },
      inventarioProfesor: {
        findMany: async () => [],
      },
      filaInventarioProfesor: {
        findMany: async () => [],
      },
      elemento: {
        findMany: async () => [],
      },
      onModuleDestroy: async () => undefined,
    } as unknown as PrismaService;
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService).useValue(prisma).compile();
    app = module.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterEach(async () => { await app.close(); });

  it('consulta profesores responsables sin asociarlos a usuarios Cosmos', async () => {
    await request(app.getHttpServer()).get('/api/v1/profesores-responsables').expect(200)
      .expect(({ body }: { body: Array<{ nombre: string }> }) => {
        expect(body).toEqual([{ id: 'profesor-1', nombre: 'Ada Lovelace' }]);
      });
  });

  it('no expone una ruta para modificar filas oficiales', async () => {
    await request(app.getHttpServer())
      .patch('/api/v1/inventarios-profesores/inventario-1/filas/fila-1')
      .send({ descripcionLiteral: 'Texto alterado' })
      .expect(404);
  });

  it('permite consultar la vista agrupada de inventario por profesor con confirmados, bajas, inconsistencias y pendientes (RF-021)', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/profesores-responsables/profesor-1/elementos?agrupado=true')
      .expect(200)
      .expect(({ body }: { body: Record<string, unknown> }) => {
        expect(body).toHaveProperty('confirmados');
        expect(body).toHaveProperty('pendientes');
        expect(body).toHaveProperty('inconsistencias');
        expect(body).toHaveProperty('bajas');
        expect(body).toHaveProperty('totales');
      });
  });
});
