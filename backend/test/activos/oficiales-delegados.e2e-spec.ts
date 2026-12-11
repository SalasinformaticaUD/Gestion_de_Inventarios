import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../../src/configure-app';
import { AuthModule } from '../../src/platform/auth/auth.module';
import { CosmosJwtService } from '../../src/platform/auth/cosmos-jwt.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { StorageService } from '../../src/platform/storage/storage.service';
import { ConsultaOficialDelegadaController } from '../../src/modules/activos/inventarios-profesores/consulta-oficial-delegada.controller';
import { ConsultaOficialDelegadaService } from '../../src/modules/activos/inventarios-profesores/consulta-oficial-delegada.service';
describe('Oficiales delegados HTTP (persistencia/JWT sustituidos)', () => {
  let app: INestApplication; let visible: boolean; let mixto: boolean;
  const id = '11111111-1111-4111-8111-111111111111';
  const tx = { inventarioProfesor: { findUnique: async () => ({ id, version: 1, archivoOriginal: { id: 'f', tipo: 'IMPORTACION' } }) },
    $queryRaw: async (sql: TemplateStringsArray) => sql.join('').includes('COUNT(*)') ? [{ total: visible ? 1n : 0n, ocultas: mixto ? 1n : 0n, cobertura: true }] : [{ id: 'fila', placa: '123' }] };
  beforeAll(async () => {
    const m = await Test.createTestingModule({ imports: [ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }), AuthModule], controllers: [ConsultaOficialDelegadaController], providers: [ConsultaOficialDelegadaService,
      { provide: PrismaService, useValue: { ...tx, $transaction: async (fn: (db: typeof tx) => Promise<unknown>) => fn(tx) } },
      { provide: StorageService, useValue: { leer: async () => ({ archivo: { mime: 'text/plain', nombreOriginal: 'original' }, contenido: Buffer.from('original') }) } }],
    }).overrideProvider(CosmosJwtService).useValue({ activo: () => true, verificar: async (token: string) => ({ id: token, administrador: false, permisos: new Set(token === 'sin-permiso' ? [] : ['INVENTARIO_CONSULTAR']), aulas: new Set([id]), bodegas: new Set() }) }).compile();
    app = m.createNestApplication(); configureApp(app); await app.init();
  });
  beforeEach(() => { visible = true; mixto = false; }); afterAll(async () => app.close());
  const get = (ruta: string, token = 'encargado') => request(app.getHttpServer()).get(`/api/v1/inventarios-profesores/consulta/${id}/${ruta}`).auth(token, { type: 'bearer' });
  it('permiso consulta permite filas paginadas sin gestionar', async () => { const r = await get('filas').expect(200); expect(r.body.total).toBe(1); expect(r.body.items).toHaveLength(1); });
  it('sin permiso rechaza', () => get('filas', 'sin-permiso').expect(403));
  it('fuera de aula oculta la versión', async () => { visible = false; await get('filas').expect(404); });
  it('mixto conserva filas y deniega original', async () => { mixto = true; const r = await get('filas').expect(200); expect(r.body.originalDisponible).toBe(false); await get('original/descarga').expect(403); });
  it('validación pagina/tamaño', () => get('filas?tamano=101').expect(400));
  it('descarga cuando todo autorizado', async () => { const r = await get('original/descarga').expect(200); expect(r.text).toBe('original'); });
});
