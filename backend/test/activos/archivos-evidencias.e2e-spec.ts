import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../../src/configure-app';
import { AuthModule } from '../../src/platform/auth/auth.module';
import { CosmosJwtService } from '../../src/platform/auth/cosmos-jwt.service';
import { ArchivosEvidenciasController } from '../../src/modules/activos/evidencias/archivos-evidencias.controller';
import { ArchivosEvidenciasService } from '../../src/modules/activos/evidencias/archivos-evidencias.service';

describe('HTTP de archivos de evidencias', () => {
  let app: INestApplication;
  const id = '11111111-1111-4111-8111-111111111111';
  const ruta = `/api/v1/elementos/${id}/evidencias/archivos`;
  const cargar = jest.fn().mockResolvedValue({ id });
  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }), AuthModule],
      controllers: [ArchivosEvidenciasController], providers: [{ provide: ArchivosEvidenciasService, useValue: {
        cargar, metadatos: async () => ({ evidenciaId: id, nombreOriginal: 'prueba.png' }),
        descargar: async () => ({ archivo: { mime: 'image/png', nombreOriginal: 'prueba.png' }, contenido: Buffer.from('binario') }),
      } }],
    }).overrideProvider(CosmosJwtService).useValue({ activo: () => true, verificar: async (token: string) => ({
      id: 'actor-real', permisos: new Set(token === 'sin-permiso' ? [] : ['ELEMENTO_EDITAR', 'INVENTARIO_CONSULTAR']),
      aulas: new Set(['aula']), bodegas: new Set(), administrador: false,
    }) }).compile();
    app = modulo.createNestApplication();
    configureApp(app);
    await app.init();
  });
  afterAll(async () => app.close());
  it('exige token y permiso para recibir multipart', async () => {
    await request(app.getHttpServer()).post(ruta).attach('archivo', Buffer.from('png'), 'prueba.png').expect(401);
    await request(app.getHttpServer()).post(ruta).set('Authorization', 'Bearer sin-permiso')
      .attach('archivo', Buffer.from('png'), 'prueba.png').expect(403);
    expect(cargar).not.toHaveBeenCalled();
  });
  it('recibe multipart y usa el actor JWT', async () => {
    await request(app.getHttpServer()).post(ruta).set('Authorization', 'Bearer valido')
      .field('actorId', 'suplantador').attach('archivo', Buffer.from('png'), 'prueba.png').expect(201);
    expect(cargar).toHaveBeenCalledWith(id, expect.objectContaining({ originalname: 'prueba.png', buffer: Buffer.from('png') }),
      expect.objectContaining({ id: 'actor-real' }));
  });
  it('rechaza descarga sin token o permiso', async () => {
    await request(app.getHttpServer()).get(ruta + '/' + id + '/descarga').expect(401);
    await request(app.getHttpServer()).get(ruta + '/' + id + '/descarga').set('Authorization', 'Bearer sin-permiso').expect(403);
  });
  it('expone metadatos y descarga privada del binario', async () => {
    await request(app.getHttpServer()).get(`${ruta}/${id}`).set('Authorization', 'Bearer valido').expect(200)
      .expect(({ body }) => expect(body.nombreOriginal).toBe('prueba.png'));
    const respuesta = await request(app.getHttpServer()).get(`${ruta}/${id}/descarga`)
      .set('Authorization', 'Bearer valido').expect(200);
    expect(respuesta.headers['cache-control']).toBe('private, no-store');
    expect(respuesta.body).toEqual(Buffer.from('binario'));
  });
});

