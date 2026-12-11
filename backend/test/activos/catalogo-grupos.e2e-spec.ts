import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { configureApp } from '../../src/configure-app';
import { AuthModule } from '../../src/platform/auth/auth.module';
import { CosmosJwtService } from '../../src/platform/auth/cosmos-jwt.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { AuditService } from '../../src/platform/audit/audit.service';
import { StorageService } from '../../src/platform/storage/storage.service';
import { GruposSimilaresController } from '../../src/modules/activos/grupos-similares/grupos-similares.controller';
import { GruposSimilaresService } from '../../src/modules/activos/grupos-similares/grupos-similares.service';
import { ArchivosFotografiasController } from '../../src/modules/activos/grupos-similares/archivos-fotografias.controller';
import { ArchivosFotografiasService } from '../../src/modules/activos/grupos-similares/archivos-fotografias.service';
describe('Catálogo HTTP: servicios/guards reales, persistencia/Storage/JWT simulados', () => {
  let app: INestApplication<App>; let ajeno = false;
  const id = '11111111-1111-4111-8111-111111111111';
  const foto = '22222222-2222-4222-8222-222222222222';
  const leer = jest.fn(async () => ({ archivo: { nombreOriginal: 'equipo.png', mime: 'image/png' }, contenido: Buffer.from('imagen') }));
  const prisma = {
    grupoElementosSimilares: {
      findMany: jest.fn(async () => [{ id, nombre: 'Equipos', creadoEn: new Date('2026-01-01'), _count: { elementos: 2 } }]),
      count: jest.fn(async () => 1),
      findUnique: jest.fn(async () => ({ elementos: [{ ubicacionActualId: 'aula' }, { ubicacionActualId: ajeno ? 'ajena' : 'aula' }] })),
    },
    fotografia: {
      findMany: jest.fn(async () => [{ id: foto, nombre: 'equipo.png', mime: 'image/png', creadaEn: new Date('2026-01-01') }]), count: jest.fn(async () => 1),
      findFirst: jest.fn(async ({ where }) => where.archivoAlmacenado.is.autorId === 'ajeno' ? null : ({ id: foto,
        archivoAlmacenado: { id: 'archivo', tipo: 'FOTOGRAFIA', autorId: 'autor', nombreOriginal: 'equipo.png', mime: 'image/png', tamanoBytes: 6 } })),
    },
  };
  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }), AuthModule],
      controllers: [GruposSimilaresController, ArchivosFotografiasController], providers: [GruposSimilaresService, ArchivosFotografiasService,
        { provide: PrismaService, useValue: { ...prisma, $transaction: (fn: (tx: typeof prisma) => unknown) => fn(prisma) } },
        { provide: AuditService, useValue: { registrar: jest.fn() } }, { provide: StorageService, useValue: { leer } }],
    }).overrideProvider(CosmosJwtService).useValue({ activo: () => true, verificar: async (token: string) => ({
      id: token === 'ajeno' ? 'ajeno' : 'autor', administrador: false, aulas: new Set(['aula']), bodegas: new Set(),
      permisos: new Set(token === 'sin-permiso' ? [] : ['INVENTARIO_CONSULTAR']),
    }) }).compile();
    app = modulo.createNestApplication(); configureApp(app); await app.init();
  });
  beforeEach(() => { ajeno = false; jest.clearAllMocks(); });
  afterAll(async () => app.close());
  const get = (path: string, token = 'autor') => request(app.getHttpServer()).get(`/api/v1${path}`).auth(token, { type: 'bearer' });
  it('publica nombre, fecha y cantidad de integrantes sin relaciones privadas', async () => {
    const r = await get('/grupos-similares?buscar=Equipo&pagina=2&tamano=1').expect(200);
    expect(r.body).toMatchObject({ total: 1, pagina: 2, tamano: 1, items: [{ id, nombre: 'Equipos', elementosTotal: 2 }] });
    expect(Object.keys(r.body.items[0]).sort()).toEqual(['creadoEn', 'elementosTotal', 'id', 'nombre']);
    expect(prisma.grupoElementosSimilares.findMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 1, take: 1 }));
  });
  it.each(['pagina=0', 'tamano=101', 'buscar=a&buscar=b', 'aulaId=ajena', 'pagina=9007199254740991'])('valida %s antes de consultar', async (q) => {
    await get(`/grupos-similares?${q}`).expect(400); expect(prisma.grupoElementosSimilares.findMany).not.toHaveBeenCalled();
  });
  it('exige JWT y permiso de consulta', async () => {
    await request(app.getHttpServer()).get('/api/v1/grupos-similares').expect(401);
    await get('/grupos-similares', 'sin-permiso').expect(403);
    expect(prisma.grupoElementosSimilares.findMany).not.toHaveBeenCalled();
  });
  it('lista fotografías y consulta sus metadatos sin realizar asociaciones', async () => {
    const r = await get(`/grupos-similares/${id}/fotografias?pagina=1&tamano=25`).expect(200);
    expect(r.body).toMatchObject({ total: 1, items: [{ id: foto, nombre: 'equipo.png' }] });
    await get(`/grupos-similares/${id}/fotografias/${foto}`).expect(200);
    expect(prisma.fotografia.findMany).toHaveBeenCalledTimes(1); expect(leer).not.toHaveBeenCalled();
  });
  it('un grupo visible no concede lectura de una fotografía ajena', async () => {
    const r = await get(`/grupos-similares/${id}/fotografias/${foto}`, 'ajeno').expect(404);
    expect(r.body).toMatchObject({ code: 'FOTOGRAFIA_ALMACENADA_NO_ENCONTRADA', correlationId: expect.any(String) });
    expect(leer).not.toHaveBeenCalled();
  });
  it('descarga mediante Storage y revalida el ámbito después de una consulta anterior', async () => {
    await get(`/grupos-similares/${id}/fotografias/${foto}/descarga`).expect(200);
    expect(leer).toHaveBeenCalledWith('archivo', 'autor', expect.objectContaining({ id: 'autor' }));
    leer.mockClear(); ajeno = true;
    await get(`/grupos-similares/${id}/fotografias/${foto}/descarga`).expect(403);
    expect(leer).not.toHaveBeenCalled();
  });
  it('rechaza UUID y filtros de fotografías no publicados', async () => {
    await get('/grupos-similares/no-uuid/fotografias').expect(400);
    await get(`/grupos-similares/${id}/fotografias?buscar=foto`).expect(400);
  });
});
