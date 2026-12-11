import { INestApplication, NotFoundException } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { configureApp } from '../../src/configure-app';
import { AuthModule } from '../../src/platform/auth/auth.module';
import { CosmosJwtService } from '../../src/platform/auth/cosmos-jwt.service';
import { AuditService } from '../../src/platform/audit/audit.service';
import { StorageService } from '../../src/platform/storage/storage.service';
import { ImportacionesService } from '../../src/platform/importaciones/importaciones.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { LectorXlsxService } from '../../src/platform/importaciones/lector-xlsx.service';
import { ImportacionLaiController } from '../../src/modules/activos/lai/importacion-lai.controller';
import { RevisionLaiService } from '../../src/modules/activos/lai/revision-lai.service';
import { ImportacionLaiService } from '../../src/modules/activos/lai/importacion-lai.service';
import { inspeccionarLai } from '../../src/modules/activos/lai/inspeccionar-lai-historico';

describe('API LAI histórico: guard real, XLSX real, persistencia/identidad criptográfica simuladas', () => {
  let app: INestApplication<App>; let original: Buffer; let registro: Record<string, unknown>;
  const id = '11111111-1111-4111-8111-111111111111'; const filaId = '22222222-2222-4222-8222-222222222222';
  const registrar = jest.fn().mockResolvedValue(undefined);
  const propia = jest.fn(async (_id: string, actor: string) => {
    if (actor !== 'admin') throw new NotFoundException({ codigo: 'IMPORTACION_NO_ENCONTRADA' });
    return { id, archivoId: id, fuente: 'LAI_HISTORICO', versionAdaptador: '1', estado: 'PREPROCESADA', opciones: {} };
  });
  const evaluar = jest.fn(async (v) => ({ clasificacion: 'LISTA', motivos: [], valoresNormalizados: v }));
  beforeAll(async () => {
    original = await readFile(join(__dirname, '../../src/modules/activos/lai/plantillas/lai-306-referencia.xlsx'));
    const metadata = (await inspeccionarLai(original)).metadata;
    registro = { id: filaId, importacionId: id, consolidadoEn: null, valoresNormalizados: { metadata, placaNormalizada: null, placaOriginal: '', ubicacionId: id, literales: { nombre: 'Monitor Dell' } } };
    const tx = { elemento: { findMany: jest.fn(async () => [{ id, nombre: 'Monitor Dell', placa: 'M1', ubicacionActualId: id }]), findUnique: jest.fn(async () => ({ id, placaNormalizada: 'M1' })) }, $queryRaw: jest.fn(async () => [{ id }]),
      importacion: { findFirst: jest.fn(async () => ({ id, archivoId: id, opciones: {}, estado: 'PREPROCESADA' })) },
      registroImportacion: { findFirst: jest.fn(async ({ where }) => where.id?.not ? null : registro), findMany: jest.fn(async () => [registro]),
        count: jest.fn(async ({ where }) => where.consolidadoEn || where.errorCodigo ? 0 : 1),
        update: jest.fn(async ({ data }) => { registro = { ...registro, ...data }; return registro; }) } };
    const modulo = await Test.createTestingModule({ imports: [ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }), AuthModule],
      controllers: [ImportacionLaiController], providers: [RevisionLaiService,
        { provide: PrismaService, useValue: { $transaction: (fn: (db: typeof tx) => unknown) => fn(tx) } },
        { provide: ImportacionesService, useValue: { propia } },
        { provide: ImportacionLaiService, useValue: { fuente: 'LAI_HISTORICO', version: '1', opciones: () => ({ archivoOriginalId: id, ubicacionId: id }), evaluar } },
        { provide: StorageService, useValue: { leer: async (_id: string, _actor: string) => ({ archivo: { id, tipo: 'IMPORTACION', extension: '.xlsx', autorId: 'admin' }, contenido: original }) } },
        { provide: AuditService, useValue: { registrar } }],
    }).overrideProvider(CosmosJwtService).useValue({ activo: () => true, verificar: async (token: string) => ({ id: token, administrador: token !== 'limitado', aulas: new Set(), bodegas: new Set(), permisos: new Set() }) }).compile();
    app = modulo.createNestApplication(); configureApp(app); await app.init();
  });
  afterAll(async () => app.close());
  const get = (ruta: string, token = 'admin') => request(app.getHttpServer()).get(`/api/v1/lai/importaciones/${ruta}`).auth(token, { type: 'bearer' });
  const post = (body: object, token = 'admin') => request(app.getHttpServer()).post(`/api/v1/lai/importaciones/${id}/registros/${filaId}/revisar`).auth(token, { type: 'bearer' }).send(body);
  it('descarga copia de lectura utilizable por el lector sin cambiar el original', async () => {
    const antes = Buffer.from(original);
    const r = await get(`archivos/${id}/normalizado`).buffer(true).parse((res, done) => {
      const partes: Buffer[] = []; res.on('data', (b) => partes.push(Buffer.from(b))); res.on('end', () => done(null, Buffer.concat(partes)));
    }).expect(200);
    expect(r.headers['content-disposition']).toContain('LAI-lectura-');
    expect((await new LectorXlsxService().extraerEnProceso(r.body)).some((f) => f.fila === 17)).toBe(true);
    expect(original).toEqual(antes);
  });
  it('previsualiza la actualización real, separada de aprobación/carga, con conteos de filas persistidas', async () => {
    const r = await get(`${id}/previsualizacion`).expect(200);
    expect(r.body.fuente.fechaFuente).toMatchObject({ original: 46218, fecha: '2026-07-15', celda: 'F147' });
    expect(r.body.fuente.aprobacionPlantilla.original).toContain('14/04/2025');
    expect(r.body).toMatchObject({ total: 1, filasConsolidadas: 0, filasConError: 0 });
  });
  it('exige identidad y administración global', async () => {
    await request(app.getHttpServer()).get(`/api/v1/lai/importaciones/${id}/previsualizacion`).expect(401);
    await get(`${id}/previsualizacion`, 'limitado').expect(403);
    await post({ confirmarLevantamiento: true }, 'limitado').expect(403);
  });
  it('no concede a otro administrador la propiedad de esta importación/original', async () => {
    await get(`${id}/previsualizacion`, 'otro-admin').expect(404);
    await get(`archivos/${id}/normalizado`, 'otro-admin').expect(404);
  });
  it('la revisión conserva actor JWT y requiere luego confirmación en Importaciones', async () => {
    const r = await post({ confirmarLevantamiento: true, fechaEfectiva: '2026-07-15T05:00:00Z', justificacion: 'Levantamiento y fecha comprobados' }).expect(201);
    expect(r.body).toMatchObject({ decision: 'PENDIENTE', decididoPor: null, valoresNormalizados: { revision: { actorId: 'admin', confirmarLevantamiento: true } } });
    expect(registrar).toHaveBeenCalledWith(expect.objectContaining({ actorId: 'admin', fuente: 'REVISION_LAI_HISTORICO' }), expect.anything());
  });
  it('rechaza suplantación y revisión sin respaldo descriptivo', async () => {
    await post({ actorId: 'otro', confirmarLevantamiento: true, fechaEfectiva: '2026-07-15T05:00:00Z', justificacion: 'Fecha y presencia comprobadas' }).expect(400);
    await post({ confirmarLevantamiento: true, fechaEfectiva: '2026-07-15T05:00:00Z', justificacion: '' }).expect(400);
  });
  it('valida UUID y desplazamiento de página', async () => {
    await get('invalido/previsualizacion').expect(400); await get(`${id}/previsualizacion?pagina=9007199254740991`).expect(400);
  });
  it('no permite revisar de nuevo una fila consolidada', async () => {
    registro.consolidadoEn = new Date();
    await post({ confirmarLevantamiento: true, fechaEfectiva: '2026-07-15T05:00:00Z', justificacion: 'No cambiar una revisión aplicada' }).expect(409);
  });
  it('propone candidatos para LAI sin placa mediante ruta autorizada', async () => {
    const r = await get(`${id}/registros/${filaId}/propuestas`).expect(200);
    expect(r.body.confirmacionHumanaRequerida).toBe(true); expect(r.body.candidatos[0].id).toBe(id);
  });
  it('revisión humana admite ID y conserva snapshot del servidor', async () => {
    registro.consolidadoEn = null;
    const r = await post({ confirmarLevantamiento: true, fechaEfectiva: '2026-07-15T05:00:00Z', justificacion: 'Identidad verificada en revisión', elementoId: id }).expect(201);
    expect(r.body.valoresNormalizados.revision).toMatchObject({ elementoId: id, placaAlRevisar: 'M1', actorId: 'admin' });
  });});
