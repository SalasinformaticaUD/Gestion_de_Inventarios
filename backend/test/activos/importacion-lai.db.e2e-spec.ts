import { randomUUID, createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Prisma, RegistroImportacion } from '@prisma/client';
import { PrismaService } from '../../src/prisma/prisma.service';
import { AuditService } from '../../src/platform/audit/audit.service';
import type { StorageService } from '../../src/platform/storage/storage.service';
import { AdaptadoresImportacionService } from '../../src/platform/importaciones/adaptadores-importacion.service';
import { ElementosService } from '../../src/modules/activos/elementos/elementos.service';
import { LaiService } from '../../src/modules/activos/lai/lai.service';
import { UbicacionesService } from '../../src/modules/activos/ubicaciones/ubicaciones.service';
import { ImportacionLaiService, type FilaLaiNormalizada } from '../../src/modules/activos/lai/importacion-lai.service';
import { UbicacionHistoricaService } from '../../src/modules/activos/lai/ubicacion-historica.service';
import { inspeccionarLai, COLUMNAS_LAI, HOJA_LAI, VERSION_LAI_HISTORICO } from '../../src/modules/activos/lai/inspeccionar-lai-historico';
const postgres = process.env.TEST_DATABASE_URL ? describe : describe.skip;
postgres('LAI histórico: consolidación, FK, rollback y concurrencia PostgreSQL', () => {
  let db: PrismaService; let original: Buffer; let inspeccion: Awaited<ReturnType<typeof inspeccionarLai>>;
  let siguienteFila = 17;
  const actor = { id: 'admin-lai', administrador: true, permisos: new Set<string>(), aulas: new Set<string>(), bodegas: new Set<string>() };
  const json = (v: unknown) => JSON.parse(JSON.stringify(v)) as Prisma.InputJsonObject;
  beforeAll(async () => {
    const esquema = new URL(process.env.TEST_DATABASE_URL!).searchParams.get('schema');
    if (!esquema?.startsWith('test_activos_')) throw new Error('Use npm run verify:lai-historico-db con base exclusiva confirmada.');
    db = new PrismaService({ datasourceUrl: process.env.TEST_DATABASE_URL }); await db.$connect();
    original = await readFile(join(__dirname, '../../src/modules/activos/lai/plantillas/lai-306-referencia.xlsx')); inspeccion = await inspeccionarLai(original);
  });
  afterAll(async () => db?.$disconnect());
  async function escenario() {
    const numero = siguienteFila++; const fila = inspeccion.filas.find((f) => f.hoja === HOJA_LAI && f.fila === numero)!;
    const audit = new AuditService(db);
    const fuente = await db.archivoAlmacenado.create({ data: { tipo: 'IMPORTACION', nombreOriginal: 'original-306.xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', extension: '.xlsx', tamanoBytes: original.length, sha256: createHash('sha256').update(original).digest('hex'), rutaLogica: randomUUID(), autorId: actor.id } });
    const derivado = await db.archivoAlmacenado.create({ data: { tipo: 'IMPORTACION', nombreOriginal: 'lectura-306.xlsx', mime: fuente.mime, extension: '.xlsx', tamanoBytes: inspeccion.contenidoNormalizado.length, sha256: createHash('sha256').update(inspeccion.contenidoNormalizado).digest('hex'), rutaLogica: randomUUID(), autorId: actor.id } });
    const a = await db.ubicacion.create({ data: { nombre: 'LAI anterior', tipo: 'AULA' } });
    const b = await db.ubicacion.create({ data: { nombre: 'Ubicación posterior', tipo: 'AULA' } });
    const e = await new ElementosService(db, audit).crear({ nombre: 'Equipo existente', placa: fila.valores.A as string, ubicacionId: b.id, actorId: actor.id });
    const opciones = json({ archivoOriginalId: fuente.id, ubicacionId: a.id, versionPlantilla: VERSION_LAI_HISTORICO, hojas: [{ nombre: HOJA_LAI, filaEncabezado: 16, columnas: COLUMNAS_LAI }] });
    const i = await db.importacion.create({ data: { archivoId: derivado.id, autorId: actor.id, fuente: 'LAI_HISTORICO', versionAdaptador: '1', estado: 'PREPROCESADA', opciones } });
    const contexto = { importacionId: i.id, archivoId: derivado.id, actorId: actor.id, opciones: i.opciones };
    // Solo almacenamiento/lector en background se sustituyen aquí; las transacciones son PostgreSQL.
    const storage = { leerOriginalImportacion: async () => ({ archivo: fuente, contenido: original }) } as unknown as StorageService;
    const adaptador = new ImportacionLaiService(db, new AdaptadoresImportacionService(), storage, new UbicacionHistoricaService(), audit);
    const preparada = (await adaptador.preparar([fila], contexto)).get(JSON.stringify([fila.hoja, fila.fila]))!;
    const v = preparada.valoresNormalizados as unknown as FilaLaiNormalizada;
    const evaluada = await adaptador.evaluar({ ...v, revision: { confirmarLevantamiento: true, fechaEfectiva: '2026-07-15T05:00:00Z', justificacion: 'Fecha y existencia comprobadas en el archivo', actorId: actor.id, revisadoEn: new Date().toISOString() } }, contexto);
    expect(evaluada.clasificacion).toBe('LISTA');
    const r = await db.registroImportacion.create({ data: { importacionId: i.id, hoja: fila.hoja, fila: fila.fila, valoresOriginales: fila.valores,
      valoresNormalizados: evaluada.valoresNormalizados, clasificacion: 'LISTA', motivos: [], decision: 'CONFIRMAR', decididoPor: actor.id, decididoEn: new Date() } });
    const aplicar = (servicio = adaptador) => db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "RegistroImportacion" WHERE id = ${r.id}::uuid FOR UPDATE`;
      const vigente = await tx.registroImportacion.findUniqueOrThrow({ where: { id: r.id } });
      const resultado = await servicio.consolidar(vigente as RegistroImportacion, contexto, tx);
      await tx.registroImportacion.update({ where: { id: r.id }, data: { resultado, consolidadoEn: vigente.consolidadoEn ?? new Date() } });
      return resultado;
    });
    return { a, b, e, r, audit, storage, adaptador, contexto, aplicar };
  }
  it('rellena historia previa, mantiene el presente y permite LAI de corte anterior', async () => {
    const s = await escenario(); const antes = await db.elemento.findUniqueOrThrow({ where: { id: s.e.id } });
    const snapshot = { ubicacion: s.b.nombre, datos: 'documento emitido antes de importar' };
    const trabajo = await db.trabajo.create({ data: { tipo: 'HOJA_VIDA_GENERAR', parametros: { elementoId: s.e.id }, autorId: actor.id, claveIdempotencia: randomUUID(), correlationId: randomUUID() } });
    const documento = await db.generacionDocumento.create({ data: { trabajoId: trabajo.id, tipo: 'HOJA_VIDA', instantanea: snapshot, filtros: {}, elementosIncluidos: [s.e.id], ambitos: { aulas: [s.b.id], global: false } } });
    await s.aplicar();
    const actual = await db.elemento.findUniqueOrThrow({ where: { id: s.e.id } });
    expect(actual).toMatchObject({ ubicacionActualId: antes.ubicacionActualId, estadoAdministrativo: antes.estadoAdministrativo, estadoOperativo: antes.estadoOperativo, estadoResponsabilidad: antes.estadoResponsabilidad, vigenteDesde: new Date('2026-07-15T05:00:00Z') });
    expect(await db.asignacionUbicacion.count({ where: { elementoId: s.e.id } })).toBe(2);
    expect((await new LaiService(db).previsualizar(s.a.id, new Date('2026-07-16'))).filas).toHaveLength(1);
    expect((await db.generacionDocumento.findUniqueOrThrow({ where: { id: documento.id } })).instantanea).toEqual(snapshot);
    await expect(db.antecedenteLai.updateMany({ where: { registroId: s.r.id }, data: { creadoPor: 'otro' } })).rejects.toThrow();
  }, 30000);
  it('dos reintentos concurrentes producen un solo antecedente/período/resultado', async () => {
    const s = await escenario(); const resultados = await Promise.all([s.aplicar(), s.aplicar()]);
    expect(resultados[0]).toEqual(resultados[1]);
    expect(await db.antecedenteLai.count({ where: { registroId: s.r.id } })).toBe(1);
    expect(await db.asignacionUbicacion.count({ where: { elementoId: s.e.id } })).toBe(2);
  }, 30000);
  it('fallar auditoría revierte antecedente, intervalo, inicio de existencia y secuencia', async () => {
    const s = await escenario(); const antes = await db.elemento.findUniqueOrThrow({ where: { id: s.e.id } });
    const mala = new ImportacionLaiService(db, new AdaptadoresImportacionService(), s.storage, new UbicacionHistoricaService(), { registrar: async () => { throw new Error('AUDITORIA_CAIDA'); } } as unknown as AuditService);
    await expect(s.aplicar(mala)).rejects.toThrow('AUDITORIA_CAIDA');
    expect(await db.antecedenteLai.count({ where: { registroId: s.r.id } })).toBe(0);
    expect(await db.asignacionUbicacion.count({ where: { elementoId: s.e.id } })).toBe(1);
    expect(await db.elemento.findUniqueOrThrow({ where: { id: s.e.id } })).toMatchObject({ vigenteDesde: antes.vigenteDesde, secuenciaHistorial: antes.secuenciaHistorial });
    expect((await db.registroImportacion.findUniqueOrThrow({ where: { id: s.r.id } })).consolidadoEn).toBeNull();
  }, 30000);
  it('un cambio de placa después de revisar no aplica a una identidad nueva', async () => {
    const s = await escenario(); await db.elemento.update({ where: { id: s.e.id }, data: { placaNormalizada: randomUUID() } });
    await expect(s.aplicar()).rejects.toMatchObject({ status: 409 });
    expect(await db.antecedenteLai.count({ where: { registroId: s.r.id } })).toBe(0);
  }, 30000);
  it('la verificación posterior limita el intervalo nuevo y conserva su observación', async () => {
    const s = await escenario(); const v = await db.verificacion.create({ data: { elementoId: s.e.id, ubicacionObservadaId: s.b.id, actorId: 'revisor-historico', verificadaEn: new Date('2026-08-01'),
      estadoAdministrativo: 'VIGENTE', estadoOperativo: 'DANADO', estadoObsolescencia: 'NO_DETERMINADA', estadoUbicacion: 'EN_UBICACION', estadoResponsabilidad: 'PENDIENTE' } });
    await s.aplicar();
    const p = await db.asignacionUbicacion.findFirstOrThrow({ where: { elementoId: s.e.id, fuente: 'LAI_HISTORICO' } });
    expect(p.vigenteHasta).toEqual(v.verificadaEn);
    expect(await db.verificacion.findUnique({ where: { id: v.id } })).toEqual(v);
  }, 30000);
  it('revalida tipo/vigencia del aula seleccionada al consolidar', async () => {
    const s = await escenario(); await new UbicacionesService(db, s.audit).actualizar(s.a.id, { tipo: 'BODEGA' }, actor);
    await expect(s.aplicar()).rejects.toMatchObject({ status: 409 });
    expect(await db.antecedenteLai.count({ where: { registroId: s.r.id } })).toBe(0);
  }, 30000);
});
