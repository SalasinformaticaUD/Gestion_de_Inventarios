import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/configure-app';
import { PrismaService } from '../../src/prisma/prisma.service';
import { LaiService } from '../../src/modules/activos/lai/lai.service';
import { HojasVidaService } from '../../src/modules/activos/hojas-vida/hojas-vida.service';
import { MantenimientosService } from '../../src/modules/activos/mantenimientos/mantenimientos.service';
import { GruposSimilaresService } from '../../src/modules/activos/grupos-similares/grupos-similares.service';
import { ConciliacionService } from '../../src/modules/activos/conciliacion/conciliacion.service';
import { ResolverConflictosService } from '../../src/modules/activos/conciliacion/resolver-conflictos.service';
import { ConciliacionInventariosWorker } from '../../src/modules/activos/conciliacion/conciliacion-inventarios.worker';

const inventarioId = '11111111-1111-4111-8111-111111111111';

describe('Lecturas documentales y mantenimientos', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService).useValue({ onModuleDestroy: async () => undefined })
      .overrideProvider(LaiService).useValue({
        previsualizar: async () => ({ aulaId: 'aula-1', filas: [], advertencias: [] }),
      })
      .overrideProvider(HojasVidaService).useValue({
        elegibles: async () => [{ elementoId: 'elemento-1', evaluacion: { elegible: true } }],
        elemento: async () => ({ evaluacion: { elegible: true }, documento: { placa: 'AB-123' } }),
      })
      .overrideProvider(MantenimientosService).useValue({
        listar: async () => [],
        crear: async () => ({ id: 'mantenimiento-1' }),
        actualizar: async () => ({ id: 'mantenimiento-1', resultado: 'Operativo' }),
      })
      .overrideProvider(GruposSimilaresService).useValue({
        crear: async () => ({ id: 'grupo-1' }),
        agregarFotografia: async () => ({ id: 'foto-1', grupoElementosSimilaresId: 'grupo-1' }),
      })
      .overrideProvider(ConciliacionService).useValue({
        conciliar: async () => ({ elementoId: 'elemento-1', estado: 'CONFIRMADO', modificado: true }),
        conciliarInventario: async () => ({ inventarioId: 'inventario-1', procesados: 1 }),
        pendientes: async () => ({ items: [], total: 0, pagina: 1, tamano: 25 }),
        conflicto: async () => ({ elemento: { id: 'elemento-1' }, candidatos: [] }),
        elementosPorProfesor: async () => [{ id: 'elemento-1' }],
      })
      .overrideProvider(ResolverConflictosService).useValue({
        resolver: async (elementoId: string, comando: { profesorResponsableId: string; justificacion: string }) => ({
          elementoId, profesorResponsableId: comando.profesorResponsableId,
          justificacion: comando.justificacion, estado: 'CONFIRMADO',
        }),
      })
      .overrideProvider(ConciliacionInventariosWorker).useValue({
        solicitar: async () => ({ id: 'trabajo-1', estado: 'PENDIENTE' }),
      })
      .compile();
    app = modulo.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => { await app.close(); });

  it('expone las previsualizaciones y valida parámetros', async () => {
    await request(app.getHttpServer()).get('/api/v1/lai/previsualizacion')
      .query({ aulaId: 'aula-1', fechaCorte: '2026-10-20T12:00:00Z' })
      .expect(200).expect(({ body }) => expect(body.aulaId).toBe('aula-1'));
    await request(app.getHttpServer()).get('/api/v1/lai/previsualizacion')
      .query({ aulaId: 'aula-1', fechaCorte: 'fecha inválida' }).expect(400);
    await request(app.getHttpServer()).get('/api/v1/hojas-vida/elegibles')
      .query({ aulaId: 'aula-1' }).expect(200);
    await request(app.getHttpServer()).get('/api/v1/hojas-vida/elementos/elemento-1')
      .expect(200).expect(({ body }) => expect(body.documento.placa).toBe('AB-123'));
  });

  it('expone lectura, alta y corrección de mantenimiento', async () => {
    await request(app.getHttpServer()).get('/api/v1/elementos/elemento-1/mantenimientos').expect(200);
    await request(app.getHttpServer()).post('/api/v1/elementos/elemento-1/mantenimientos')
      .send({
        tipo: 'CORRECTIVO', descripcion: 'Cambio de fuente', responsable: 'Técnico',
        realizadoEn: '2026-10-20T12:00:00Z', actorId: 'usuario-1',
      }).expect(201);
    await request(app.getHttpServer()).patch('/api/v1/mantenimientos/mantenimiento-1')
      .send({ resultado: 'Operativo' }).expect(200);
  });

  it('expone creación de grupo y registro de fotografía compartida', async () => {
    await request(app.getHttpServer()).post('/api/v1/grupos-similares')
      .send({ nombre: 'Osciloscopios', elementoIds: ['elemento-1', 'elemento-2'] })
      .expect(201);
    await request(app.getHttpServer()).post('/api/v1/grupos-similares/grupo-1/fotografia')
      .send({
        referenciaAlmacenamiento: 'fotos/osciloscopio.jpg',
        nombre: 'osciloscopio.jpg', mime: 'image/jpeg', actorId: 'usuario-1',
      }).expect(201);
  });

  it('expone conciliación individual, por inventario y consultas de depuración', async () => {
    await request(app.getHttpServer()).post('/api/v1/conciliacion/elementos/elemento-1')
      .send({ actorId: 'usuario-1' }).expect(201);
    await request(app.getHttpServer()).post(`/api/v1/conciliacion/inventarios/${inventarioId}`)
      .send({ actorId: 'usuario-1' }).expect(202);
    await request(app.getHttpServer()).get('/api/v1/conciliacion/pendientes').expect(200);
    await request(app.getHttpServer()).get('/api/v1/conciliacion/conflictos/elemento-1').expect(200);
    await request(app.getHttpServer()).post('/api/v1/conciliacion/conflictos/elemento-1/resolver')
      .send({ profesorResponsableId: 'profesor-1', justificacion: 'Acta firmada', actorId: 'usuario-1' })
      .expect(201).expect(({ body }) => expect(body).toMatchObject({
        estado: 'CONFIRMADO', justificacion: 'Acta firmada',
      }));
    await request(app.getHttpServer()).post('/api/v1/conciliacion/conflictos/elemento-1/resolver')
      .send({ profesorResponsableId: 'profesor-1', actorId: 'usuario-1' }).expect(400);
    await request(app.getHttpServer()).get('/api/v1/profesores-responsables/profesor-1/elementos')
      .expect(200);
    await request(app.getHttpServer()).post('/api/v1/conciliacion/elementos/elemento-1')
      .send({}).expect(400);
  });
});
