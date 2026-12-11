import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../../src/configure-app';
import { AuthModule } from '../../src/platform/auth/auth.module';
import { CosmosJwtService } from '../../src/platform/auth/cosmos-jwt.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { AuditService } from '../../src/platform/audit/audit.service';
import { AlertasService } from '../../src/platform/alertas/alertas.service';
import { AdaptadoresImportacionService } from '../../src/platform/importaciones/adaptadores-importacion.service';
import { UbicacionPendienteController } from '../../src/modules/activos/migracion/ubicacion-pendiente.controller';
import { UbicacionPendienteService } from '../../src/modules/activos/migracion/ubicacion-pendiente.service';

describe('RF-079 HTTP público (DB/JWT criptográfico simulados)', () => {
  let app: INestApplication; const id = '11111111-1111-4111-8111-111111111111';
  const tx = { registroImportacion: { findUnique: jest.fn() }, $queryRaw: jest.fn().mockResolvedValue([{ id }]),
    elemento: { findUnique: jest.fn().mockResolvedValue({ id, ubicacionActualId: null, vigenteHasta: null, estadoAdministrativo: 'VIGENTE', estadoUbicacion: 'EN_UBICACION' }), update: jest.fn() },
    asignacionUbicacion: { findFirst: jest.fn().mockResolvedValue(null), create: jest.fn(async ({ data }) => ({ id, ...data })) }, observacion: { create: jest.fn() } };
  const audit = { registrar: jest.fn() }; const alertas = { resolver: jest.fn() };
  beforeAll(async () => {
    const m = await Test.createTestingModule({ imports: [ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }), AuthModule], controllers: [UbicacionPendienteController], providers: [UbicacionPendienteService,
      { provide: PrismaService, useValue: { $transaction: async (fn: (db: typeof tx) => Promise<unknown>) => fn(tx) } }, { provide: AuditService, useValue: audit }, { provide: AlertasService, useValue: alertas }, { provide: AdaptadoresImportacionService, useValue: { registrar: jest.fn() } }],
    }).overrideProvider(CosmosJwtService).useValue({ activo: () => true, verificar: async (token: string) => ({ id: token, administrador: token === 'admin', aulas: new Set([id]), permisos: new Set(), bodegas: new Set() }) }).compile();
    app = m.createNestApplication(); configureApp(app); await app.init();
  });
  beforeEach(() => { tx.registroImportacion.findUnique.mockResolvedValue({ consolidadoEn: new Date(), importacion: { fuente: 'ELEMENTO_MIGRACION' }, resultado: { elementoId: id, origen: 'fuente' } }); });
  afterAll(async () => app.close());
  const post = (body: object, token = 'admin', registroId = id) => request(app.getHttpServer()).post(`/api/v1/elementos/migracion/registros/${registroId}/ubicacion`).auth(token, { type: 'bearer' }).send(body);
  it('exige JWT', () => request(app.getHttpServer()).post(`/api/v1/elementos/migracion/registros/${id}/ubicacion`).send({}).expect(401));
  it('rechaza limitado aunque tenga aula', () => post({}, 'limitado').expect(403));
  it('valida UUID', () => post({}, 'admin', 'invalido').expect(400));
  it('no admite actor del cliente', () => post({ ubicacionId: id, justificacion: 'Inspección documentada', actorId: 'otro' }).expect(400));
  it('registra ubicación usando actor JWT y error público', async () => {
    const r = await post({ ubicacionId: id, justificacion: 'Inspección documentada' }).expect(201);
    expect(r.body.ubicacionId).toBe(id); expect(audit.registrar).toHaveBeenCalledWith(expect.objectContaining({ actorId: 'admin', accion: 'CONFIRM' }), tx);
  });
  it('no convierte un registro de otro origen en pendiente', async () => {
    tx.registroImportacion.findUnique.mockResolvedValueOnce({ consolidadoEn: new Date(), importacion: { fuente: 'HOJA_VIDA' }, resultado: { elementoId: id } });
    const r = await post({ ubicacionId: id, justificacion: 'Inspección documentada' }).expect(404); expect(JSON.stringify(r.body)).toContain('PENDIENTE_MIGRACION_NO_ENCONTRADO');
  });
});
