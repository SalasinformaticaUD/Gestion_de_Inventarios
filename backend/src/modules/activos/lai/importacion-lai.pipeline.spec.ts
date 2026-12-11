import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { Workbook } from 'exceljs';
import type { Prisma, RegistroImportacion, Trabajo } from '@prisma/client';
import type { PrismaService } from '../../../prisma/prisma.service';
import { AuditService } from '../../../platform/audit/audit.service';
import type { JobsService } from '../../../platform/jobs/jobs.service';
import type { JobsWorker, ManejadorTrabajo } from '../../../platform/jobs/jobs.worker';
import type { StorageService } from '../../../platform/storage/storage.service';
import { AdaptadoresImportacionService } from '../../../platform/importaciones/adaptadores-importacion.service';
import { ImportacionesService } from '../../../platform/importaciones/importaciones.service';
import { LectorXlsxService } from '../../../platform/importaciones/lector-xlsx.service';
import { ImportacionLaiService, type FilaLaiNormalizada } from './importacion-lai.service';
import { RevisionLaiService } from './revision-lai.service';
import { UbicacionHistoricaService } from './ubicacion-historica.service';
import { COLUMNAS_LAI, HOJA_LAI, inspeccionarLai, VERSION_LAI_HISTORICO } from './inspeccionar-lai-historico';

describe('LAI real + lector/adaptador/revisión/motor comunes, persistencia y lease simulados', () => {
  async function entorno(derivadoAlterado = false, duplicarOrigen = false) {
    const archivoId = randomUUID(), derivadoId = randomUUID(), ubicacionId = randomUUID(), importacionId = randomUUID();
    let original = await readFile(join(__dirname, 'plantillas/lai-306-referencia.xlsx'));
    if (duplicarOrigen) { const w = new Workbook(); await w.xlsx.load(original as never); const s = w.getWorksheet(HOJA_LAI)!; s.getCell('A18').value = s.getCell('A17').value; original = Buffer.from(await w.xlsx.writeBuffer()); }
    const inspeccion = await inspeccionarLai(original);
    if (derivadoAlterado) {
      const w = new Workbook(); await w.xlsx.load(inspeccion.contenidoNormalizado as never);
      w.getWorksheet(HOJA_LAI)!.getCell('C17').value = 'Descripción alterada fuera del original';
      inspeccion.contenidoNormalizado = Buffer.from(await w.xlsx.writeBuffer());
    }
    const sha256 = createHash('sha256').update(original).digest('hex');
    const opciones = { archivoOriginalId: archivoId, ubicacionId, versionPlantilla: VERSION_LAI_HISTORICO, hojas: [{ nombre: HOJA_LAI, filaEncabezado: 16, columnas: COLUMNAS_LAI }] };
    const ids = [randomUUID(), randomUUID()]; const posterior = new Date('2026-10-01T00:00:00Z');
    let estado = {
      i: { id: importacionId, archivoId: derivadoId, autorId: 'actor', fuente: 'LAI_HISTORICO', versionAdaptador: '1', estado: 'CREADA', opciones },
      elementos: ids.map((id, indice) => ({ id, nombre: `Elemento ${indice}`, placa: indice ? '2023032200245' : '2023032200102', placaNormalizada: indice ? '2023032200245' : '2023032200102', vigenteDesde: posterior, vigenteHasta: null,
        ubicacionActualId: 'ubicacion-posterior', estadoUbicacion: 'EN_UBICACION', estadoAdministrativo: 'VIGENTE', estadoOperativo: 'FUNCIONANDO', estadoObsolescencia: 'NO_DETERMINADA', estadoResponsabilidad: 'PENDIENTE' })),
      periodos: ids.map((elementoId) => ({ id: randomUUID(), elementoId, ubicacionId: 'ubicacion-posterior', vigenteDesde: posterior, vigenteHasta: null as Date | null })),
      registros: new Map<string, RegistroImportacion>(), antecedentes: [] as Record<string, unknown>[], auditorias: [] as Record<string, unknown>[],
    };
    let fallaAuditoria = false;
    const tx = {
      alertaCondicion: { updateMany: jest.fn(async () => ({ count: 0 })) },
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'bloqueado' }]),
      ubicacion: { findFirst: jest.fn(async () => ({ id: ubicacionId, tipo: 'AULA' })) },
      elemento: { findMany: jest.fn(async ({ where }) => estado.elementos.filter((e) => e.placaNormalizada === where.placaNormalizada)),
        findUnique: jest.fn(async ({ where }) => estado.elementos.find((e) => e.id === where.id)),
        update: jest.fn(async ({ where, data }) => Object.assign(estado.elementos.find((e) => e.id === where.id)!, data)) },
      asignacionUbicacion: { findMany: jest.fn(async ({ where }) => estado.periodos.filter((p) => p.elementoId === where.elementoId)),
        create: jest.fn(async ({ data }) => { const p = { id: randomUUID(), ...data }; estado.periodos.push(p); return p; }) },
      verificacion: { findMany: jest.fn(async () => []) }, estadoHistoricoElemento: { findMany: jest.fn(async () => []) },
      archivoAlmacenado: { findFirst: jest.fn(async ({ where }) => where.id === archivoId && where.autorId === 'actor' ? { id: archivoId, sha256 } : null) },
      antecedenteLai: {
        findUnique: jest.fn(async ({ where }) => estado.antecedentes.find((a) => a.huellaFuente === where.huellaFuente_hoja_fila.huellaFuente && a.hoja === where.huellaFuente_hoja_fila.hoja && a.fila === where.huellaFuente_hoja_fila.fila) ?? null),
        create: jest.fn(async ({ data }) => { estado.antecedentes.push(data); return data; }),
      },
      importacion: { findFirst: jest.fn(async () => estado.i), findUniqueOrThrow: jest.fn(async () => estado.i), update: jest.fn(async ({ data }) => Object.assign(estado.i, data)) },
      registroImportacion: {
        findMany: jest.fn(async ({ where }) => [...estado.registros.values()].filter((r) => !where.OR || where.OR.some((v: { hoja: string; fila: number }) => v.hoja === r.hoja && v.fila === r.fila))),
        createMany: jest.fn(async ({ data }) => { for (const d of data) if (![...estado.registros.values()].some((r) => r.hoja === d.hoja && r.fila === d.fila)) { const r = { ...d, id: randomUUID(), decision: 'PENDIENTE', decididoPor: null, consolidadoEn: null, resultado: null, errorCodigo: null }; estado.registros.set(r.id, r); } }),
        groupBy: jest.fn(async () => [{ clasificacion: 'INCOMPLETA', _count: estado.registros.size }]),
        findFirst: jest.fn(async ({ where }) => estado.registros.get(where.id)),
        update: jest.fn(async ({ where, data }) => { const r = { ...estado.registros.get(where.id)!, ...data }; estado.registros.set(r.id, r); return r; }),
        updateMany: jest.fn(async ({ where, data }) => { const r = estado.registros.get(where.id)!; if (!r.consolidadoEn) estado.registros.set(r.id, { ...r, ...data }); return { count: 1 }; }),
      },
      auditoriaEvento: { create: jest.fn(async ({ data }) => { if (fallaAuditoria && data.entidad === 'AntecedenteLai') { fallaAuditoria = false; throw new Error('AUDITORIA_CAIDA'); } estado.auditorias.push(data); return data; }) },
    };
    const transaccion = async <T>(fn: (db: Prisma.TransactionClient) => Promise<T>) => {
      const previo = structuredClone(estado); try { return await fn(tx as unknown as Prisma.TransactionClient); } catch (e) { estado = previo; throw e; }
    };
    const prisma = { ...tx, $transaction: transaccion } as unknown as PrismaService;
    const audit = new AuditService(prisma);
    const storage = { leerOriginalImportacion: jest.fn(async (id: string, actor: string) => {
      if (actor !== 'actor') throw new Error('ARCHIVO_AJENO');
      return { archivo: { id, sha256, autorId: actor }, contenido: id === archivoId ? original : inspeccion.contenidoNormalizado };
    }) } as unknown as StorageService;
    const handlers = new Map<string, ManejadorTrabajo>();
    const worker = { registrar: (tipo: string, fn: ManejadorTrabajo) => handlers.set(tipo, fn) } as unknown as JobsWorker;
    const jobs = { conLease: (_t: Trabajo, fn: (db: Prisma.TransactionClient) => Promise<unknown>) => transaccion(fn) } as unknown as JobsService;
    const registro = new AdaptadoresImportacionService(); const historica = new UbicacionHistoricaService();
    const adaptador = new ImportacionLaiService(prisma, registro, storage, historica, audit); adaptador.onModuleInit();
    const lector = new LectorXlsxService(); jest.spyOn(lector, 'extraer').mockImplementation((b) => lector.extraerEnProceso(b));
    const engine = new ImportacionesService(prisma, storage, jobs, worker, audit, registro, lector); engine.onModuleInit();
    const revision = new RevisionLaiService(prisma, engine, adaptador, storage, audit);
    const ctx = { signal: new AbortController().signal, progreso: jest.fn().mockResolvedValue(undefined) };
    await handlers.get('IMPORTACION_PROCESAR')!({ id: randomUUID(), autorId: 'actor', parametros: { importacionId } } as unknown as Trabajo, ctx);
    const filas = () => [...estado.registros.values()].filter((r) => r.hoja === HOJA_LAI && [17, 18].includes(r.fila));
    const revisar = async (r: RegistroImportacion, extra = {}) => {
      const revisada = await revision.revisar(importacionId, r.id, { confirmarLevantamiento: true, fechaEfectiva: '2026-07-15T05:00:00Z', justificacion: 'Levantamiento físico y fecha comprobados contra el LAI de origen', ...extra }, 'actor');
      if (revisada.clasificacion !== 'LISTA') throw new Error(JSON.stringify({ motivos: revisada.motivos }));
      await engine.decidir(importacionId, r.id, 'actor', 'CONFIRMAR');
    };
    const ejecutar = (registros = filas().map((r) => r.id), signal = ctx.signal) => handlers.get('IMPORTACION_CONSOLIDAR')!({ id: randomUUID(), autorId: 'actor', parametros: { importacionId, registros } } as unknown as Trabajo, { ...ctx, signal });
    return { estado: () => estado, filas, revisar, ejecutar, adaptador, revision, prisma, tx, opciones, importacionId, archivoId, ubicacionId, ids,
      contexto: { importacionId, archivoId: derivadoId, actorId: 'actor', opciones }, falla: () => { fallaAuditoria = true; } };
  }
  it('archivo real → staging → revisión → confirmación → consolidación, conservando ubicación posterior y estados', async () => {
    const e = await entorno(); const antes = structuredClone(e.estado().elementos); const periodos = structuredClone(e.estado().periodos);
    expect(e.filas().every((r) => r.clasificacion === 'INCOMPLETA')).toBe(true);
    expect((e.filas()[0].valoresNormalizados as unknown as FilaLaiNormalizada).metadata.fechaFuente.original).toBe(46218);
    for (const r of e.filas()) await e.revisar(r);
    await e.ejecutar();
    expect(e.estado().antecedentes).toHaveLength(2); expect(e.estado().periodos).toHaveLength(4);
    expect(e.estado().periodos.slice(0, 2)).toEqual(periodos);
    e.estado().elementos.forEach((elemento, i) => {
      expect(elemento).toMatchObject({ ...antes[i], vigenteDesde: new Date('2026-07-15T05:00:00Z') });
    });
    expect(e.filas().every((r) => r.consolidadoEn && r.resultado)).toBe(true);
    await e.ejecutar(); expect(e.estado().antecedentes).toHaveLength(2); expect(e.estado().periodos).toHaveLength(4);
  }, 15000);
  it('rollback de fila y auditoría, otras filas continúan; reintento solo confirma la pendiente', async () => {
    const e = await entorno(); for (const r of e.filas()) await e.revisar(r); e.falla(); await e.ejecutar();
    expect(e.estado().antecedentes).toHaveLength(1); expect(e.estado().periodos).toHaveLength(3);
    expect(e.filas().filter((r) => r.consolidadoEn)).toHaveLength(1);
    expect(e.filas().filter((r) => r.errorCodigo)).toHaveLength(1);
    await e.ejecutar(); expect(e.estado().antecedentes).toHaveLength(2);
    expect(e.filas().every((r) => r.consolidadoEn && !r.errorCodigo)).toBe(true);
  }, 15000);
  it('reevalúa una discrepancia creada después de confirmar y no escribe historia', async () => {
    const e = await entorno(); const r = e.filas()[0]; await e.revisar(r);
    e.estado().periodos.push({ id: randomUUID(), elementoId: e.ids[0], ubicacionId: 'otra', vigenteDesde: new Date('2026-01-01'), vigenteHasta: new Date('2026-09-01') });
    await e.ejecutar([r.id]); expect(e.estado().antecedentes).toHaveLength(0);
    const guardada = e.estado().registros.get(r.id)!; expect(guardada.consolidadoEn).toBeNull(); expect(guardada.errorCodigo).toBe('CONSOLIDACION_FILA_FALLIDA');
    const v = await e.adaptador.evaluar(guardada.valoresNormalizados as unknown as FilaLaiNormalizada, e.contexto);
    expect(v.motivos).toContain('UBICACION_HISTORICA_DISCREPANTE'); expect(v.valoresNormalizados.diagnostico).toBeTruthy();
  }, 15000);
  it('una fecha corregida necesita respaldo existente del autor y conserva la fecha original', async () => {
    const e = await entorno(); const r = e.filas()[0];
    const evaluada = await e.revision.revisar(e.importacionId, r.id, { confirmarLevantamiento: true, fechaEfectiva: '2026-07-16T05:00:00Z', justificacion: 'Corrección documental revisada',
      correccionFecha: { fecha: '2026-07-16', justificacion: 'Respaldo documental inexistente', archivoRespaldoId: randomUUID() } }, 'actor');
    expect(evaluada.clasificacion).toBe('INCOMPLETA'); expect(evaluada.motivos).toContain('CORRECCION_FECHA_SIN_RESPALDO_VALIDO');
    expect((evaluada.valoresNormalizados as unknown as FilaLaiNormalizada).metadata.fechaFuente.fecha).toBe('2026-07-15');
    await expect(e.revisar(evaluada, { actorId: 'suplantado' })).rejects.toMatchObject({ status: 400 });
  }, 15000);
  it('sin correspondencia no crea elemento ni traduce Activo/Físico a estados', async () => {
    const e = await entorno(); const r = [...e.estado().registros.values()].find((v) => (v.valoresNormalizados as unknown as FilaLaiNormalizada).placaNormalizada && v.clasificacion === 'EN_CONFLICTO')!;
    expect(r.motivos).toContain('ELEMENTO_SIN_CORRESPONDENCIA');
    expect(e.estado().elementos).toHaveLength(2); expect(e.estado().antecedentes).toHaveLength(0);
    const v = e.filas()[0].valoresNormalizados as unknown as FilaLaiNormalizada;
    expect(v.literales.estado).toBe('Activo'); expect(v.literales.fisico).toBe('X'); expect(v.metadata.personasOrigen).toBeTruthy();
  }, 15000);
  it('cancelación de lease no publica efectos ni marca filas consolidadas', async () => {
    const e = await entorno(); await e.revisar(e.filas()[0]); const c = new AbortController(); c.abort();
    await expect(e.ejecutar(undefined, c.signal)).rejects.toThrow('Lease perdido');
    expect(e.estado().antecedentes).toHaveLength(0); expect(e.filas().every((r) => !r.consolidadoEn)).toBe(true);
  }, 15000);
  it('acepta corrección respaldada y registra por separado fecha original, corregida y actor', async () => {
    const e = await entorno(); const r = e.filas()[0];
    await e.revisar(r, { fechaEfectiva: '2026-07-16T05:00:00Z', correccionFecha: { fecha: '2026-07-16', justificacion: 'Fecha contrastada con el respaldo declarado', archivoRespaldoId: e.archivoId } });
    await e.ejecutar([r.id]);
    expect(e.estado().antecedentes[0]).toMatchObject({ creadoPor: 'actor', respaldoId: e.archivoId, fechaFuente: new Date('2026-07-16'), revision: { actorId: 'actor', correccionFecha: { fecha: '2026-07-16' } },
      procedencia: { metadata: { fechaFuente: { original: 46218, fecha: '2026-07-15' } } } });
  }, 15000);
  it('no elige una identidad cuando hay otra coincidencia histórica', async () => {
    const e = await entorno(); e.estado().elementos.push({ ...e.estado().elementos[0], id: randomUUID() });
    const v = await e.adaptador.evaluar(e.filas()[0].valoresNormalizados as unknown as FilaLaiNormalizada, e.contexto);
    expect(v.clasificacion).toBe('EN_CONFLICTO'); expect(v.motivos).toContain('IDENTIDAD_HISTORICA_AMBIGUA');
  }, 15000);
  it('un derivado alterado no se vuelve consolidable mediante revisión humana de fecha', async () => {
    const e = await entorno(true); const r = e.filas()[0];
    const revisada = await e.revision.revisar(e.importacionId, r.id, { confirmarLevantamiento: true, fechaEfectiva: '2026-07-15T05:00:00Z', justificacion: 'Se revisa la fecha, no se permite alterar el original' }, 'actor');
    expect(revisada.motivos).toContain('DERIVADO_NO_CORRESPONDE_ORIGINAL');
    expect(revisada.clasificacion).not.toBe('LISTA'); expect(e.estado().antecedentes).toHaveLength(0);
  }, 15000);
  it('placas repetidas en el original permanecen duplicadas tras la revisión', async () => {
    const e = await entorno(false, true); expect(e.filas().every((r) => r.clasificacion === 'DUPLICADA')).toBe(true);
    const r = await e.revision.revisar(e.importacionId, e.filas()[0].id, { confirmarLevantamiento: true, fechaEfectiva: '2026-07-15T05:00:00Z', justificacion: 'La revisión de fecha no decide entre filas duplicadas' }, 'actor');
    expect(r.clasificacion).toBe('DUPLICADA'); expect(e.estado().antecedentes).toHaveLength(0);
  }, 15000);
});
