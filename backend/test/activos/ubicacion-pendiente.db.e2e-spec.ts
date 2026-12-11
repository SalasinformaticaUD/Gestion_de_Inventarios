import { normalizarPlaca } from '../../src/modules/activos/domain/normalizar-placa';
import { randomUUID, createHash } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../src/prisma/prisma.service';
import { AuditService } from '../../src/platform/audit/audit.service';
import { AlertasService } from '../../src/platform/alertas/alertas.service';
import { AdaptadoresImportacionService } from '../../src/platform/importaciones/adaptadores-importacion.service';
import { UbicacionPendienteService } from '../../src/modules/activos/migracion/ubicacion-pendiente.service';
const postgres = process.env.TEST_DATABASE_URL ? describe : describe.skip;
postgres('RF-079 PostgreSQL exclusivo', () => {
  let db: PrismaService;
  const admin = { id: 'admin-rf079', administrador: true, aulas: new Set<string>(), bodegas: new Set<string>(), permisos: new Set<string>() };
  beforeAll(async () => {
    if (process.env.TEST_DATABASE_CONFIRMED !== 'true' || !new URL(process.env.TEST_DATABASE_URL!).searchParams.get('schema')?.startsWith('test_activos_')) throw new Error('Use verify:ubicacion-pendiente-db con base exclusiva confirmada');
    db = new PrismaService({ datasourceUrl: process.env.TEST_DATABASE_URL }); await db.$connect();
  });
  afterAll(async () => db?.$disconnect());
  async function escenario() {
    const nonce = randomUUID(); const audit = new AuditService(db); const alertas = new AlertasService(db);
    const service = new UbicacionPendienteService(db, new AdaptadoresImportacionService(), alertas, audit);
    const archivo = await db.archivoAlmacenado.create({ data: { tipo: 'IMPORTACION', nombreOriginal: 'migracion.xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', extension: '.xlsx', tamanoBytes: 1, sha256: createHash('sha256').update(nonce).digest('hex'), rutaLogica: nonce, autorId: admin.id } });
    const opciones = { ubicacionPendiente: true, hojas: [{ nombre: 'Carga', filaEncabezado: 1, columnas: { nombre: 'A', placa: 'B' } }] };
    const importacion = await db.importacion.create({ data: { archivoId: archivo.id, autorId: admin.id, fuente: service.fuente, opciones, estado: 'PREPROCESADA', versionAdaptador: '1' } });
    const contexto = { importacionId: importacion.id, archivoId: archivo.id, actorId: admin.id, opciones };
    const fila = { hoja: 'Carga', fila: 2, valores: { A: 'Equipo migrado', B: nonce } };
    const validacion = await service.validar(fila, contexto);
    const registro = await db.registroImportacion.create({ data: { importacionId: importacion.id, hoja: fila.hoja, fila: 2, valoresOriginales: fila.valores, valoresNormalizados: validacion.valoresNormalizados, clasificacion: 'LISTA', motivos: [], decision: 'CONFIRMAR', decididoPor: admin.id } });
    const consolidar = () => db.$transaction(async tx => {
      const resultado = await service.consolidar(registro, contexto, tx);
      await tx.registroImportacion.update({ where: { id: registro.id }, data: { resultado, consolidadoEn: new Date() } });
      return resultado;
    });
    const aula = await db.ubicacion.create({ data: { nombre: nonce, tipo: 'AULA' } });
    return { service, audit, registro, contexto, consolidar, aula, confirmar: () => service.confirmar(registro.id, { ubicacionId: aula.id, justificacion: 'Confirmado con inspección física' }, admin) };
  }
  it('concurrente incorporación y confirmación no duplican elemento/período/alerta', async () => {
    const e = await escenario(); const resultados = await Promise.all([e.consolidar(), e.consolidar()]);
    const id = resultados[0].elementoId as string; expect(resultados[1].elementoId).toBe(id);
    expect(await db.alertaCondicion.count({ where: { recursoId: id, estado: 'ABIERTA' } })).toBe(1);
    await Promise.all([e.confirmar(), e.confirmar()]);
    expect(await db.asignacionUbicacion.count({ where: { elementoId: id } })).toBe(1);
    expect(await db.alertaCondicion.count({ where: { recursoId: id, estado: 'ABIERTA' } })).toBe(0);
    expect((await db.elemento.findUniqueOrThrow({ where: { id } })).ubicacionActualId).toBe(e.aula.id);
  });
  it('fallo auditoría revierte elemento, alerta e historial', async () => {
    const e = await escenario(); jest.spyOn(e.audit, 'registrar').mockRejectedValueOnce(new Error('fallo auditoría'));
    await expect(e.consolidar()).rejects.toThrow('fallo auditoría');
    expect(await db.elemento.count({ where: { placaNormalizada: normalizarPlaca((e.registro.valoresOriginales as Prisma.JsonObject).B as string) } })).toBe(0);
    expect((await db.registroImportacion.findUniqueOrThrow({ where: { id: e.registro.id } })).consolidadoEn).toBeNull();
  });
  it('fallo auditoría de confirmar revierte puntero, período y resolución', async () => {
    const e = await escenario(); const r = await e.consolidar(); const id = r.elementoId as string;
    jest.spyOn(e.audit, 'registrar').mockRejectedValueOnce(new Error('fallo confirmación'));
    await expect(e.confirmar()).rejects.toThrow('fallo confirmación');
    expect((await db.elemento.findUniqueOrThrow({ where: { id } })).ubicacionActualId).toBeNull();
    expect(await db.asignacionUbicacion.count({ where: { elementoId: id } })).toBe(0);
    expect(await db.alertaCondicion.count({ where: { recursoId: id, estado: 'ABIERTA' } })).toBe(1);
  });
});
