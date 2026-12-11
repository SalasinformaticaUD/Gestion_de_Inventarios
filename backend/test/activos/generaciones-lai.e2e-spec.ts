import { GeneracionesDocumentalesService } from '../../src/platform/documentos/generaciones-documentales.service';
import { DocumentosController } from '../../src/platform/documentos/documentos.controller';
import { DocumentosService } from '../../src/platform/documentos/documentos.service';
import { DocumentosLaiAdapter } from '../../src/modules/activos/lai/documentos-lai.adapter';
import { INestApplication } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import type { Prisma, Trabajo, ArchivoAlmacenado, GeneracionLai } from '@prisma/client';
import { Workbook } from 'exceljs';
import { configureApp } from '../../src/configure-app';
import { PrismaService } from '../../src/prisma/prisma.service';
import { AuthModule } from '../../src/platform/auth/auth.module';
import { CosmosJwtService } from '../../src/platform/auth/cosmos-jwt.service';
import { AutorizacionCosmosService } from '../../src/platform/auth/autorizacion-cosmos.service';
import type { UsuarioCosmos } from '../../src/platform/auth/auth.contract';
import { AuditService } from '../../src/platform/audit/audit.service';
import { JobsService } from '../../src/platform/jobs/jobs.service';
import { JobsWorker, type ManejadorTrabajo } from '../../src/platform/jobs/jobs.worker';
import { StorageService } from '../../src/platform/storage/storage.service';
import { PoliticaArchivoCosmosService } from '../../src/platform/storage/politica-archivo-cosmos.service';
import { GeneracionesLaiController } from '../../src/modules/activos/lai/generaciones-lai.controller';
import { GeneracionesLaiService } from '../../src/modules/activos/lai/generaciones-lai.service';
import { RenderizadorLaiService } from '../../src/modules/activos/lai/renderizador-lai.service';
import { LaiService } from '../../src/modules/activos/lai/lai.service';

describe('Generación LAI HTTP + renderizador + Storage real, PostgreSQL/JWT/lease simulados', () => {
  jest.setTimeout(30_000);
  const aulaId = '11111111-1111-4111-8111-111111111111';
  const id = '22222222-2222-4222-8222-222222222222';
  const entrada = { aulaId, fechaCorte: '2026-11-04T12:00:00.000Z', claveIdempotencia: 'solicitud-prueba' };
  let app: INestApplication<App>; let carpeta: string; let almacen: StorageService;
  let trabajo: Trabajo; let generacion: GeneracionLai | null; let archivos: Map<string, ArchivoAlmacenado>;
  let procesar: ManejadorTrabajo; let jobs: JobsService; let capturar: jest.Mock;
  let crearArchivo: jest.Mock;
  const usuario = (token: string): UsuarioCosmos => ({ id: token === 'otro-autor' ? 'otro' : 'actor', administrador: false,
    permisos: new Set(token === 'sin-permiso' ? [] : ['DOCUMENTO_LAI_GENERAR']),
    aulas: new Set([token === 'otra-aula' ? '33333333-3333-4333-8333-333333333333' : aulaId]), bodegas: new Set() });

  beforeAll(async () => {
    carpeta = await mkdtemp(join(tmpdir(), 'nucleo-lai-'));
    crearArchivo = jest.fn(async ({ data }: { data: ArchivoAlmacenado }) => { const archivo = { ...data, creadoEn: new Date() }; archivos.set(archivo.id, archivo); return archivo; });
    const prisma = {
      $transaction: (op: (tx: unknown) => Promise<unknown>) => op(prisma),
      $queryRaw: jest.fn(async () => [{ id }]),
      ubicacion: { findFirst: jest.fn(async () => ({ id: aulaId })) },
      archivoAlmacenado: {
        create: crearArchivo,
        findUnique: jest.fn(async ({ where }: { where: { id: string } }) => archivos.get(where.id) ?? null),
        delete: jest.fn(async ({ where }: { where: { id: string } }) => { const archivo = archivos.get(where.id); archivos.delete(where.id); return archivo; }),
      },
      trabajo: {
        upsert: jest.fn(async ({ create }: { create: Partial<Trabajo> }) => trabajo ??= ({ ...create, id, estado: 'PENDIENTE', progreso: 0, intentos: 0,
          resultadoArchivoId: null, errorCodigo: null, creadoEn: new Date() } as Trabajo)),
        findFirst: jest.fn(async ({ where }: { where: Prisma.TrabajoWhereInput }) => {
          if (!trabajo || (where.id && where.id !== trabajo.id) || (where.autorId && where.autorId !== trabajo.autorId) ||
            (where.resultadoArchivoId && where.resultadoArchivoId !== trabajo.resultadoArchivoId)) return null;
          return { ...trabajo, generacionLai: generacion };
        }),
        findUniqueOrThrow: jest.fn(async () => ({ ...trabajo, generacionLai: generacion })),
        update: jest.fn(async ({ data }: { data: Partial<Trabajo> }) => { trabajo = { ...trabajo, ...data }; return trabajo; }),
        updateMany: jest.fn(async ({ data }: { data: Partial<Trabajo> }) => { trabajo = { ...trabajo, ...data }; return { count: 1 }; }),
      },
      generacionLai: {
        upsert: jest.fn(async ({ create }: { create: GeneracionLai }) => generacion ??= { ...create, creadoEn: new Date(), generadoEn: null }),
        update: jest.fn(async ({ data }: { data: Partial<GeneracionLai> }) => generacion = { ...generacion!, ...data }),
      },
      auditoriaEvento: { create: jest.fn(async () => ({})) },
    };
    const cliente = prisma as unknown as PrismaService;
    jobs = new JobsService(cliente);
    const worker = { registrar: (_tipo: string, handler: ManejadorTrabajo) => { procesar = handler; } } as JobsWorker;
    almacen = new StorageService(cliente, new ConfigService({ STORAGE_ROOT: carpeta, MAX_FILE_SIZE_MB: 10 }), new PoliticaArchivoCosmosService(cliente));
    capturar = jest.fn(async () => ({ aulaNombre: 'Aula real de prueba', elementosIncluidos: [{ id: 'id-interno-no-imprimir', nombreOperativo: 'Equipo' }],
      previsualizacion: { aulaId, fechaCorte: new Date(entrada.fechaCorte), advertencias: [{ codigo: 'SIN_PLACA', filas: [1], placaNormalizada: null }],
        filas: [{ numero: 1, placa: { valor: '', fuente: 'NO_DISPONIBLE' }, descripcion: { valor: '  Descripción oficial literal  ', fuente: 'INVENTARIO_OFICIAL' },
          profesorResponsable: { valor: '', fuente: 'NO_DISPONIBLE' }, estadoResponsabilidad: 'PENDIENTE' }] } }));
    const modulo = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }), AuthModule], controllers: [DocumentosController, GeneracionesLaiController],
      providers: [{ provide: GeneracionesDocumentalesService, useValue: { plantillas: async () => [] } }, DocumentosService, DocumentosLaiAdapter, GeneracionesLaiService, RenderizadorLaiService, AutorizacionCosmosService,
        { provide: PrismaService, useValue: cliente }, { provide: JobsService, useValue: jobs }, { provide: JobsWorker, useValue: worker },
        { provide: AuditService, useValue: new AuditService(cliente) }, { provide: StorageService, useValue: almacen }, { provide: LaiService, useValue: { capturar } }],
    }).overrideProvider(CosmosJwtService).useValue({ activo: () => true, verificar: async (token: string) => usuario(token) }).compile();
    const renderizador = modulo.get(RenderizadorLaiService);
    jest.spyOn(renderizador, 'renderizar').mockImplementation((datos, solicitud) => renderizador.renderizarEnProceso(datos, solicitud));
    app = modulo.createNestApplication(); configureApp(app); await app.init();
  });
  afterAll(async () => { await app?.close(); if (carpeta) await rm(carpeta, { recursive: true, force: true }); });
  beforeEach(() => { trabajo = undefined!; generacion = null; archivos = new Map(); capturar.mockClear(); crearArchivo.mockClear(); });
  const ejecutar = async () => {
    trabajo = { ...trabajo, estado: 'PROCESANDO', leaseToken: id };
    const resultado = await procesar(trabajo, { signal: new AbortController().signal, progreso: async () => undefined });
    await jobs.completar(trabajo, resultado?.resultadoArchivoId);
  };

  it('exige JWT, permiso y aula; valida parámetros sin identidad libre del cuerpo', async () => {
    await request(app.getHttpServer()).post('/api/v1/lai/generaciones').send(entrada).expect(401);
    for (const token of ['sin-permiso', 'otra-aula']) await request(app.getHttpServer()).post('/api/v1/lai/generaciones').auth(token, { type: 'bearer' }).send(entrada).expect(403);
    await request(app.getHttpServer()).post('/api/v1/lai/generaciones').auth('valido', { type: 'bearer' }).send({ ...entrada, actorId: 'ajeno' }).expect(400);
    expect(trabajo).toBeUndefined();
  });

  it('solicita, procesa y descarga XLSX real conservado; conserva advertencias y metadatos', async () => {
    const creada = await request(app.getHttpServer()).post('/api/v1/lai/generaciones').auth('valido', { type: 'bearer' }).send(entrada).expect(202);
    expect(creada.body.estado).toBe('PENDIENTE');
    await request(app.getHttpServer()).get(`/api/v1/lai/generaciones/${id}/descarga`).auth('valido', { type: 'bearer' }).expect(409);
    await ejecutar();
    const detalle = await request(app.getHttpServer()).get(`/api/v1/lai/generaciones/${id}`).auth('valido', { type: 'bearer' }).expect(200);
    expect(detalle.body).toMatchObject({ estado: 'COMPLETADO', actorId: 'actor', metadatos: { fechaCorte: entrada.fechaCorte,
      elementosIncluidos: ['id-interno-no-imprimir'], advertencias: [{ codigo: 'SIN_PLACA' }], plantilla: { aprobacionInstitucional: false } } });
    const descarga = await request(app.getHttpServer()).get(`/api/v1/lai/generaciones/${id}/descarga`).auth('valido', { type: 'bearer' }).buffer(true).parse((respuesta, fin) => {
      const partes: Buffer[] = []; respuesta.on('data', (parte: Buffer) => partes.push(parte));
      respuesta.on('end', () => fin(null, Buffer.concat(partes))); respuesta.on('error', fin);
    }).expect(200);
    expect(descarga.headers['content-type']).toContain('spreadsheetml');
    const libro = new Workbook(); await libro.xlsx.load(descarga.body);
    const textos: string[] = []; libro.worksheets[0].eachRow((fila) => fila.eachCell((celda) => textos.push(celda.text)));
    expect(textos).toContain('  Descripción oficial literal  '); expect(textos.join(' ')).not.toContain('id-interno-no-imprimir');
    expect(archivos.size).toBe(1);
  });

  it('reutiliza solicitud y resultado al reintentar; rechaza la clave con otros parámetros', async () => {
    await request(app.getHttpServer()).post('/api/v1/lai/generaciones').auth('valido', { type: 'bearer' }).send(entrada).expect(202);
    await ejecutar(); await ejecutar();
    expect(capturar).toHaveBeenCalledTimes(1); expect(crearArchivo).toHaveBeenCalledTimes(1);
    await request(app.getHttpServer()).post('/api/v1/lai/generaciones').auth('valido', { type: 'bearer' }).send(entrada).expect(202);
    await request(app.getHttpServer()).post('/api/v1/lai/generaciones').auth('valido', { type: 'bearer' }).send({ ...entrada, administrativos: { sede: 'Otra' } }).expect(409);
  });

  it('deniega otro autor y ámbito revocado también en Storage genérico', async () => {
    await request(app.getHttpServer()).post('/api/v1/lai/generaciones').auth('valido', { type: 'bearer' }).send(entrada).expect(202);
    await ejecutar();
    await request(app.getHttpServer()).get(`/api/v1/lai/generaciones/${id}`).auth('otro-autor', { type: 'bearer' }).expect(404);
    await request(app.getHttpServer()).get(`/api/v1/lai/generaciones/${id}/descarga`).auth('otra-aula', { type: 'bearer' }).expect(403);
    await expect(almacen.leer(trabajo.resultadoArchivoId!, 'actor', usuario('otra-aula'))).rejects.toThrow();
    await expect(almacen.leer(trabajo.resultadoArchivoId!, 'actor', { ...usuario('valido'), permisos: new Set(['DOCUMENTO_HOJA_VIDA_GENERAR']) })).rejects.toThrow();
  });

  it('no publica éxito si Storage falla y reintenta con la misma instantánea', async () => {
    await request(app.getHttpServer()).post('/api/v1/lai/generaciones').auth('valido', { type: 'bearer' }).send(entrada).expect(202);
    const fallo = jest.spyOn(almacen, 'guardar').mockRejectedValueOnce(new Error('fallo disco'));
    await expect(ejecutar()).rejects.toThrow('fallo disco');
    expect(trabajo.resultadoArchivoId).toBeNull(); expect(trabajo.estado).not.toBe('COMPLETADO');
    await ejecutar(); expect(trabajo.estado).toBe('COMPLETADO'); expect(capturar).toHaveBeenCalledTimes(1);
    fallo.mockRestore();
  });
  it('expone catálogo y ciclo común con permiso y propiedad', async () => {
    await request(app.getHttpServer()).get('/api/v1/documentos/plantillas').expect(401);
    const catalogo = await request(app.getHttpServer()).get('/api/v1/documentos/plantillas?tipo=LAI').auth('valido', { type: 'bearer' }).expect(200);
    expect(catalogo.body[0].tipo).toBe('LAI');
    await request(app.getHttpServer()).post('/api/v1/documentos/generaciones').auth('sin-permiso', { type: 'bearer' }).send({ tipo: 'LAI', solicitud: entrada }).expect(403);
    await request(app.getHttpServer()).post('/api/v1/documentos/generaciones').auth('valido', { type: 'bearer' }).send({ tipo: 'LAI', solicitud: entrada }).expect(202);
    await ejecutar();
    await request(app.getHttpServer()).get('/api/v1/documentos/generaciones/' + id).auth('otro-autor', { type: 'bearer' }).expect(404);
    await request(app.getHttpServer()).get('/api/v1/documentos/generaciones/' + id).auth('valido', { type: 'bearer' }).expect(200);
    const descarga = await request(app.getHttpServer()).get('/api/v1/documentos/generaciones/' + id + '/descarga').auth('valido', { type: 'bearer' }).buffer(true).parse((respuesta, fin) => { const partes: Buffer[] = []; respuesta.on('data', (parte: Buffer) => partes.push(parte)); respuesta.on('end', () => fin(null, Buffer.concat(partes))); respuesta.on('error', fin); }).expect(200);
    const libro = new Workbook();
    await libro.xlsx.load(descarga.body);
    expect(libro.worksheets.length).toBeGreaterThan(0);
  });});



