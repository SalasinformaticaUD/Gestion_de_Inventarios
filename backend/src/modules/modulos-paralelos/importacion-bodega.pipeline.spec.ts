import type { Prisma, RegistroImportacion, Trabajo } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../platform/audit/audit.service';
import type { JobsService } from '../../platform/jobs/jobs.service';
import type { JobsWorker, ManejadorTrabajo } from '../../platform/jobs/jobs.worker';
import type { StorageService } from '../../platform/storage/storage.service';
import { AdaptadoresImportacionService } from '../../platform/importaciones/adaptadores-importacion.service';
import { ImportacionesService } from '../../platform/importaciones/importaciones.service';
import { LectorXlsxService } from '../../platform/importaciones/lector-xlsx.service';
import { ImportacionBodegaService } from './importacion-bodega.service';
import { BodegaService } from './bodega.service';
import { BodegaApiService } from './bodega-api.service';
import { EventosModulosParalelosService } from './eventos-modulos-paralelos.service';

describe('Adaptador de bodega conectado al motor común (persistencia simulada)', () => {
  function entorno(fallarConsolidacion = false) {
    const categoriaId = '11111111-1111-4111-8111-111111111111';
    const importacion = { id: 'importacion', archivoId: 'archivo', autorId: 'actor', estado: 'PREPROCESADA',
      fuente: 'INVENTARIO_BODEGA', versionAdaptador: '1', opciones: { categoriaId, hojas: [{ nombre: 'Hoja', filaEncabezado: 1,
        columnas: { nombre: 'A', presentacion: 'B', factorUnidades: 'C', existenciasCerradas: 'D', unidadesSueltas: 'E' } }] } };
    const filas = ['primera', 'segunda'].map((id, indice) => ({ id, importacionId: importacion.id, hoja: 'Hoja', fila: indice + 2,
      clasificacion: 'LISTA', decision: 'CONFIRMAR', decididoPor: 'actor', consolidadoEn: null, resultado: null,
      valoresNormalizados: { categoriaId, nombre: id, presentacion: 'Caja', factorUnidades: 50, existenciasCerradas: 10, unidadesSueltas: 2 },
    } as unknown as RegistroImportacion));
    let registros = new Map(filas.map((fila) => [fila.id, fila]));
    let insumos: string[] = [];
    const auditorias: Prisma.AuditoriaEventoCreateInput[] = [];
    let fallar = fallarConsolidacion;
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      importacion: { findUniqueOrThrow: jest.fn().mockResolvedValue(importacion) },
      categoriaBodega: { findUnique: jest.fn().mockResolvedValue({ id: categoriaId }) },
      insumoBodega: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockImplementation(async ({ data }) => {
          const id = data.nombre; insumos.push(id); return { id, ...data };
        }),
      },
      registroImportacion: {
        findFirst: jest.fn().mockImplementation(async ({ where }) => registros.get(where.id)),
        update: jest.fn().mockImplementation(async ({ where, data }) => { const fila = { ...registros.get(where.id), ...data }; registros.set(where.id, fila); return fila; }),
        updateMany: jest.fn().mockImplementation(async ({ where, data }) => { registros.set(where.id, { ...registros.get(where.id)!, ...data }); return { count: 1 }; }),
      },
      auditoriaEvento: { create: jest.fn().mockImplementation(async ({ data }) => {
        if (fallar && data.accion === 'CONSOLIDATE') { fallar = false; throw new Error('fallo audit consolidación'); }
        auditorias.push(data); return data;
      }) },
    };
    const prisma = { importacion: { findFirst: jest.fn().mockResolvedValue(importacion) } } as unknown as PrismaService;
    const conLease = async (_trabajo: Trabajo, operar: (cliente: Prisma.TransactionClient) => Promise<void>) => {
      const anteriores = new Map(registros); const creados = [...insumos]; const n = auditorias.length;
      try { await operar(tx as unknown as Prisma.TransactionClient); }
      catch (error) { registros = anteriores; insumos = creados; auditorias.splice(n); throw error; }
    };
    const jobs = { conLease } as unknown as JobsService;
    const handlers = new Map<string, ManejadorTrabajo>();
    const worker = { registrar: (tipo: string, handler: ManejadorTrabajo) => handlers.set(tipo, handler) } as unknown as JobsWorker;
    const adaptadores = new AdaptadoresImportacionService(); const audit = new AuditService(prisma);
    const eventos = { auditar: (cliente: Prisma.TransactionClient, actorId: string, accion: 'CREATE', entidad: string, entidadId: string, valoresDespues: unknown) => audit.registrar({ actorId, accion, entidad, entidadId, fuente: 'BODEGA', valoresDespues }, cliente) } as unknown as EventosModulosParalelosService;
    new ImportacionBodegaService(prisma, adaptadores, new BodegaApiService(new BodegaService(prisma, eventos))).onModuleInit();
    new ImportacionesService(prisma, {} as StorageService, jobs, worker, audit, adaptadores, new LectorXlsxService()).onModuleInit();
    const ejecutar = () => handlers.get('IMPORTACION_CONSOLIDAR')!({ autorId: 'actor', parametros: { importacionId: 'importacion', registros: ['primera', 'segunda'] } } as unknown as Trabajo,
      { signal: new AbortController().signal, progreso: jest.fn().mockResolvedValue(undefined) });
    return { ejecutar, registros: () => registros, insumos: () => insumos, auditorias, tx };
  }

  it('persiste resultado de procedencia y omite registros ya consolidados al reejecutar el trabajo', async () => {
    const e = entorno(); await e.ejecutar(); await e.ejecutar();
    expect(e.insumos()).toEqual(['primera', 'segunda']);
    expect(e.tx.insumoBodega.create).toHaveBeenCalledTimes(2);
    expect(e.registros().get('primera')?.resultado).toMatchObject({ insumoId: 'primera', saldoInicialNormalizado: 502, archivoId: 'archivo', hoja: 'Hoja', fila: 2 });
    expect(e.auditorias.map((a) => a.accion)).toEqual(['CREATE', 'CONSOLIDATE', 'CREATE', 'CONSOLIDATE']);
    expect(e.tx.insumoBodega.create.mock.calls.map(([entrada]) => entrada.data.saldoNormalizado)).toEqual([502, 502]);
    expect(e.tx.insumoBodega.create.mock.calls[0][0].data.kardex.create).toMatchObject({ tipo: 'INVENTARIO_INICIAL', saldoNormalizado: 502, actorId: 'actor' });
  });

  it('revierte la fila si falla la auditoría del motor y continúa las filas independientes', async () => {
    const e = entorno(true); await e.ejecutar();
    expect(e.insumos()).toEqual(['segunda']);
    expect(e.registros().get('primera')).toMatchObject({ consolidadoEn: null, resultado: null, errorCodigo: 'CONSOLIDACION_FILA_FALLIDA' });
    expect(e.registros().get('segunda')?.consolidadoEn).toBeInstanceOf(Date);
    expect(e.auditorias).toHaveLength(2);
    await e.ejecutar();
    expect(e.insumos()).toEqual(['segunda', 'primera']);
  });

  it('no crea inventario inicial para filas pendientes de confirmación', async () => {
    const e = entorno();
    e.registros().set('primera', { ...e.registros().get('primera')!, decision: 'PENDIENTE' });
    await e.ejecutar();
    expect(e.insumos()).toEqual(['segunda']);
    expect(e.registros().get('primera')?.consolidadoEn).toBeNull();
  });

  it('rechaza un insumo creado después del staging sin reemplazar ni sumar existencias', async () => {
    const e = entorno();
    e.tx.insumoBodega.findFirst.mockResolvedValue({ id: 'insumo-existente' } as never);
    await e.ejecutar();
    expect(e.tx.insumoBodega.create).not.toHaveBeenCalled();
    expect(e.insumos()).toEqual([]);
    expect(e.registros().get('primera')).toMatchObject({ consolidadoEn: null, errorCodigo: 'CONSOLIDACION_FILA_FALLIDA' });
  });
});
