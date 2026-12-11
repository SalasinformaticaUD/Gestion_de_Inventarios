import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/configure-app';

describe('Plataforma HTTP (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => { await app.close(); });

  it('responde salud con conexión PostgreSQL', async () => {
    await request(app.getHttpServer()).get('/api/v1/health').expect(200)
      .expect({ status: 'ok', database: 'ok' });
  });

  it('asigna correlación también a respuestas exitosas', async () => {
    await request(app.getHttpServer()).get('/api/v1/health').expect(200)
      .expect((response) => { expect(response.headers['x-correlation-id']).toMatch(/^[\w-]+$/); });
  });

  it('expone OpenAPI y error uniforme con correlación', async () => {
    await request(app.getHttpServer()).get('/api/docs-json').expect(200)
      .expect((response) => { expect(response.body.openapi).toMatch(/^3\./); });
    await request(app.getHttpServer()).get('/api/v1/ruta-inexistente')
      .set('x-correlation-id', 'prueba-123').expect(404)
      .expect((response) => {
        expect(response.body).toMatchObject({ statusCode: 404, code: 'NO_ENCONTRADO', correlationId: 'prueba-123' });
      });
  });

  it('permite CORS solo para el origen configurado', async () => {
    await request(app.getHttpServer()).options('/api/v1/health')
      .set('Origin', 'http://localhost:3001')
      .set('Access-Control-Request-Method', 'GET')
      .expect(204)
      .expect('access-control-allow-origin', 'http://localhost:3001');
    const response = await request(app.getHttpServer()).options('/api/v1/health')
      .set('Origin', 'https://origen-no-autorizado.test')
      .set('Access-Control-Request-Method', 'GET');
    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});
