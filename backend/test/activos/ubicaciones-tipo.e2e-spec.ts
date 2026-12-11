import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { configureApp } from '../../src/configure-app';
import { PrismaService } from '../../src/prisma/prisma.service';
import { AuditService } from '../../src/platform/audit/audit.service';
import { AuthModule } from '../../src/platform/auth/auth.module';
import { CosmosJwtService } from '../../src/platform/auth/cosmos-jwt.service';
import { UbicacionesController } from '../../src/modules/activos/ubicaciones/ubicaciones.controller';
import { UbicacionesService } from '../../src/modules/activos/ubicaciones/ubicaciones.service';

describe('PATCH público de ubicación: guards reales y persistencia simulada', () => {
  let app: INestApplication<App>;
  const id = '11111111-1111-4111-8111-111111111111';
  let actual: { id: string; nombre: string; tipo: string };
  let referencias: Set<string>;
  const registrar = jest.fn();
  const tx = {
    $queryRaw: jest.fn(async (sql: TemplateStringsArray) => sql.join('').includes('SELECT (') ? [{ enUso: false }] : [{ id }]),
    ubicacion: {
      findFirst: jest.fn(async ({ where }: { where: { OR?: Record<string, unknown>[] } }) => where.OR
        ? (where.OR.some((r) => Object.keys(r).some((k) => referencias.has(k))) ? { id } : null) : { ...actual }),
      update: jest.fn(async ({ data }: { data: object }) => Object.assign(actual, data)),
    },
    trabajo: { findFirst: jest.fn(async () => null) },
    generacionDocumento: { findFirst: jest.fn(async () => null) },
    generacionLai: { findFirst: jest.fn(async () => null) },
  };
  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }), AuthModule],
      controllers: [UbicacionesController],
      providers: [UbicacionesService,
        { provide: PrismaService, useValue: { $transaction: (fn: (db: typeof tx) => unknown) => fn(tx) } },
        { provide: AuditService, useValue: { registrar } }],
    }).overrideProvider(CosmosJwtService).useValue({ activo: () => true,
      verificar: async (token: string) => ({ id: 'actor-jwt', administrador: token === 'admin', permisos: new Set(), aulas: new Set(), bodegas: new Set() }),
    }).compile();
    app = modulo.createNestApplication(); configureApp(app); await app.init();
  });
  beforeEach(() => { actual = { id, nombre: 'Aula original', tipo: 'AULA' }; referencias = new Set(); jest.clearAllMocks(); });
  afterAll(async () => app.close());
  const patch = (body: object, token = 'admin') => request(app.getHttpServer()).patch(`/api/v1/ubicaciones/${id}`).auth(token, { type: 'bearer' }).send(body);
  it('corrige sin uso y obtiene el actor exclusivamente del JWT', async () => {
    await patch({ tipo: 'BODEGA', actorId: 'suplantado' }).expect(200);
    expect(actual.tipo).toBe('BODEGA');
    expect(registrar).toHaveBeenCalledWith(expect.objectContaining({ actorId: 'actor-jwt' }), tx);
  });
  it.each(['elementosActuales', 'asignacionesUbicacion', 'movimientosDestino', 'verificaciones'])('rechaza referencias %s con error público y sin edición parcial', async (relacion) => {
    referencias.add(relacion);
    const r = await patch({ nombre: 'No debe persistir', tipo: 'BODEGA' }).expect(409);
    expect(r.body).toMatchObject({ statusCode: 409, code: 'UBICACION_TIPO_CON_REFERENCIAS', message: expect.stringContaining('conservar su tipo'), correlationId: expect.any(String) });
    expect(actual).toEqual({ id, nombre: 'Aula original', tipo: 'AULA' });
    expect(tx.ubicacion.update).not.toHaveBeenCalled(); expect(registrar).not.toHaveBeenCalled();
  });
  it('permite el mismo tipo y renombrado con referencias históricas', async () => {
    referencias.add('asignacionesUbicacion');
    await patch({ tipo: 'AULA', nombre: 'Nombre corregido' }).expect(200);
    expect(actual.nombre).toBe('Nombre corregido'); expect(registrar).toHaveBeenCalledTimes(1);
  });
  it('conserva autorización global antes de leer o escribir', async () => {
    await patch({ tipo: 'BODEGA' }, 'limitado').expect(403);
    expect(tx.$queryRaw).not.toHaveBeenCalled(); expect(tx.ubicacion.update).not.toHaveBeenCalled();
  });
  it('conserva la exigencia de JWT', async () => {
    await request(app.getHttpServer()).patch(`/api/v1/ubicaciones/${id}`).send({ tipo: 'BODEGA' }).expect(401);
    expect(tx.$queryRaw).not.toHaveBeenCalled();
  });
});
