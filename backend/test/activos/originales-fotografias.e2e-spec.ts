import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../../src/configure-app';
import { AuthModule } from '../../src/platform/auth/auth.module';
import { CosmosJwtService } from '../../src/platform/auth/cosmos-jwt.service';
import { InventariosProfesoresController } from '../../src/modules/activos/inventarios-profesores/inventarios-profesores.controller';
import { InventariosProfesoresService } from '../../src/modules/activos/inventarios-profesores/inventarios-profesores.service';
import { OriginalesInventariosService } from '../../src/modules/activos/inventarios-profesores/originales-inventarios.service';
import { ArchivosFotografiasController } from '../../src/modules/activos/grupos-similares/archivos-fotografias.controller';
import { ArchivosFotografiasService } from '../../src/modules/activos/grupos-similares/archivos-fotografias.service';

describe('HTTP de originales y fotografías autorizadas', () => {
  let app: INestApplication;
  const id = '11111111-1111-4111-8111-111111111111';
  const cargar = jest.fn().mockResolvedValue({ id });
  const buscarPlaca = jest.fn().mockResolvedValue([]);
  const descargar = async () => ({ archivo: { mime: 'image/png', nombreOriginal: 'original.png' }, contenido: Buffer.from('binario') });
  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ imports: [ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }), AuthModule],
      controllers: [InventariosProfesoresController, ArchivosFotografiasController], providers: [
        { provide: InventariosProfesoresService, useValue: { buscarPlaca } },
        { provide: OriginalesInventariosService, useValue: { metadatos: async () => ({ version: 1 }), descargar } },
        { provide: ArchivosFotografiasService, useValue: { cargar, metadatos: async () => ({ fotografiaId: id }), descargar } },
      ],
    }).overrideProvider(CosmosJwtService).useValue({ activo: () => true, verificar: async (token: string) => ({
      id: 'actor', administrador: token === 'admin', aulas: new Set(['aula']), bodegas: new Set(),
      permisos: new Set(token === 'gestor' || token === 'admin' ? ['INVENTARIO_PROFESOR_GESTIONAR'] :
        token === 'editor' ? ['ELEMENTO_EDITAR', 'INVENTARIO_CONSULTAR'] : ['INVENTARIO_CONSULTAR']),
    }) }).compile();
    app = modulo.createNestApplication();
    configureApp(app);
    await app.init();
  });
  afterAll(async () => app.close());
  it('exige identidad y permiso global al recuperar el original', async () => {
    const ruta = `/api/v1/inventarios-profesores/${id}/original`;
    await request(app.getHttpServer()).get(ruta).expect(401);
    await request(app.getHttpServer()).get(ruta).set('Authorization', 'Bearer lector').expect(403);
    await request(app.getHttpServer()).get(ruta).set('Authorization', 'Bearer gestor').expect(403);
    await request(app.getHttpServer()).get(ruta).set('Authorization', 'Bearer admin').expect(200)
      .expect(({ body }) => expect(body.version).toBe(1));
    const respuesta = await request(app.getHttpServer()).get(`${ruta}/descarga`).set('Authorization', 'Bearer admin').expect(200);
    expect(respuesta.body).toEqual(Buffer.from('binario'));
  });
  it('conserva la búsqueda de la placa literal original sin colisión con rutas nuevas', async () => {
    await request(app.getHttpServer()).get('/api/v1/inventarios-profesores/buscar-placa/original')
      .set('Authorization', 'Bearer admin').expect(200);
    expect(buscarPlaca).toHaveBeenCalledWith('original');
  });
  it('distingue permiso de consultar del de asociar una fotografía multipart', async () => {
    const ruta = `/api/v1/grupos-similares/${id}/fotografias`;
    await request(app.getHttpServer()).post(`${ruta}/archivos`).set('Authorization', 'Bearer lector')
      .attach('archivo', Buffer.from('png'), 'foto.png').expect(403);
    await request(app.getHttpServer()).post(`${ruta}/archivos`).set('Authorization', 'Bearer editor')
      .field('actorId', 'suplantador').attach('archivo', Buffer.from('png'), 'foto.png').expect(201);
    expect(cargar).toHaveBeenCalledWith(id, expect.objectContaining({ originalname: 'foto.png' }), expect.objectContaining({ id: 'actor' }));
    const respuesta = await request(app.getHttpServer()).get(`${ruta}/${id}/descarga`)
      .set('Authorization', 'Bearer lector').expect(200);
    expect(respuesta.body).toEqual(Buffer.from('binario'));
    expect(respuesta.headers['cache-control']).toBe('private, no-store');
  });
});
