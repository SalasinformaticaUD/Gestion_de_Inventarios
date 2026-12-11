import type { Prisma, RegistroImportacion, Trabajo } from '@prisma/client';
import type { PrismaService } from '../../../prisma/prisma.service';
import { AuditService } from '../../../platform/audit/audit.service';
import type { JobsService } from '../../../platform/jobs/jobs.service';
import type { JobsWorker, ManejadorTrabajo } from '../../../platform/jobs/jobs.worker';
import type { StorageService } from '../../../platform/storage/storage.service';
import { AdaptadoresImportacionService } from '../../../platform/importaciones/adaptadores-importacion.service';
import { ImportacionesService } from '../../../platform/importaciones/importaciones.service';
import { LectorXlsxService } from '../../../platform/importaciones/lector-xlsx.service';
import { ImportacionMantenimientosService } from './importacion-mantenimientos.service';
import { MantenimientosService } from './mantenimientos.service';

describe('Adaptador de mantenimientos conectado al motor común (persistencia simulada)', () => {
  function entorno(fallarConsolidacion = false) {
    const elementoId = '11111111-1111-4111-8111-111111111111';
    const importacion = { id: 'importacion', archivoId: 'archivo', autorId: 'actor', estado: 'PREPROCESADA',
      fuente: 'MANTENIMIENTO', versionAdaptador: '1', opciones: { hojas: [{ nombre: 'Hoja', filaEncabezado: 1,
        columnas: { elementoId: 'A', realizadoEn: 'B', tipo: 'C', descripcion: 'D', responsable: 'E' } }] } };
    const filas = ['primera', 'segunda'].map((id, indice) => ({ id, importacionId: importacion.id, hoja: 'Hoja', fila: indice + 2,
      clasificacion: 'LISTA', decision: 'CONFIRMAR', decididoPor: 'actor', consolidadoEn: null, resultado: null,
      valoresOriginales: { A: elementoId, B: '2025-01-02', C: 'PREVENTIVO', D: id, E: 'Técnico' },
      valoresNormalizados: { elementoId, placaNormalizada: null, tipo: 'PREVENTIVO', descripcion: id, responsable: 'Técnico', realizadoEn: '2025-01-02' },
    } as unknown as RegistroImportacion));
    let registros = new Map(filas.map((fila) => [fila.id, fila]));
    let mantenimientos: string[] = [];
    const auditorias: Prisma.AuditoriaEventoCreateInput[] = [];
    let fallar = fallarConsolidacion;
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      importacion: { findUniqueOrThrow: jest.fn().mockResolvedValue(importacion) },
      elemento: { findUnique: jest.fn().mockResolvedValue({ placaNormalizada: null, vigenteHasta: null, estadoAdministrativo: 'VIGENTE' }),
        findMany: jest.fn().mockResolvedValue([{ id: elementoId, placaNormalizada: null }]), update: jest.fn() },
      mantenimiento: { create: jest.fn().mockImplementation(async ({ data }) => {
        const id = data.descripcion; mantenimientos.push(id); return { id, ...data };
      }) },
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
      const anteriores = new Map(registros); const creados = [...mantenimientos]; const n = auditorias.length;
      try { await operar(tx as unknown as Prisma.TransactionClient); }
      catch (error) { registros = anteriores; mantenimientos = creados; auditorias.splice(n); throw error; }
    };
    const jobs = { conLease } as unknown as JobsService;
    const handlers = new Map<string, ManejadorTrabajo>();
    const worker = { registrar: (tipo: string, handler: ManejadorTrabajo) => handlers.set(tipo, handler) } as unknown as JobsWorker;
    const adaptadores = new AdaptadoresImportacionService(); const audit = new AuditService(prisma);
    new ImportacionMantenimientosService(prisma, adaptadores, new MantenimientosService(prisma, audit)).onModuleInit();
    new ImportacionesService(prisma, {} as StorageService, jobs, worker, audit, adaptadores, new LectorXlsxService()).onModuleInit();
    const ejecutar = () => handlers.get('IMPORTACION_CONSOLIDAR')!({ autorId: 'actor', parametros: { importacionId: 'importacion', registros: ['primera', 'segunda'] } } as unknown as Trabajo,
      { signal: new AbortController().signal, progreso: jest.fn().mockResolvedValue(undefined) });
    return { ejecutar, registros: () => registros, mantenimientos: () => mantenimientos, auditorias, tx };
  }

  it('persiste resultado de procedencia y omite registros ya consolidados al reejecutar el trabajo', async () => {
    const e = entorno(); await e.ejecutar(); await e.ejecutar();
    expect(e.mantenimientos()).toEqual(['primera', 'segunda']);
    expect(e.tx.mantenimiento.create).toHaveBeenCalledTimes(2);
    expect(e.registros().get('primera')?.resultado).toMatchObject({ mantenimientoId: 'primera', archivoId: 'archivo', hoja: 'Hoja', fila: 2 });
    expect(e.auditorias.map((a) => a.accion)).toEqual(['CREATE', 'CONSOLIDATE', 'CREATE', 'CONSOLIDATE']);
    expect(e.tx.elemento.update).not.toHaveBeenCalled();
  });

  it('revierte la fila si falla la auditoría del motor y continúa las filas independientes', async () => {
    const e = entorno(true); await e.ejecutar();
    expect(e.mantenimientos()).toEqual(['segunda']);
    expect(e.registros().get('primera')).toMatchObject({ consolidadoEn: null, resultado: null, errorCodigo: 'CONSOLIDACION_FILA_FALLIDA' });
    expect(e.registros().get('segunda')?.consolidadoEn).toBeInstanceOf(Date);
    expect(e.auditorias).toHaveLength(2);
    await e.ejecutar();
    expect(e.mantenimientos()).toEqual(['segunda', 'primera']);
  });
});
