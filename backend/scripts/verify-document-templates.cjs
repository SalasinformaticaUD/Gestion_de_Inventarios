require('dotenv').config();
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { mkdtemp, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { spawnSync } = require('node:child_process');
const { PrismaClient } = require('@prisma/client');
const { ConfigService } = require('@nestjs/config');
const { Workbook } = require('exceljs');
const { PlantillasService } = require('../dist/platform/documentos/plantillas.service');
const { StorageService } = require('../dist/platform/storage/storage.service');
const { AuditService } = require('../dist/platform/audit/audit.service');
async function main() {
 const base = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
 const admin = new PrismaClient({ datasourceUrl: base });
 const schema = 'test_plantillas_' + randomUUID().replaceAll('-', '');
 const url = new URL(base); url.searchParams.set('schema', schema);
 const carpeta = await mkdtemp(join(tmpdir(), 'plantillas-'));
 let db;
 try {
  await admin.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`);
  const migration = spawnSync(process.execPath, [require.resolve('prisma/build/index.js'),'migrate','deploy'], { env: { ...process.env, DATABASE_URL: url.toString() }, encoding: 'utf8' });
  assert.equal(migration.status, 0, migration.stderr);
  db = new PrismaClient({ datasourceUrl: url.toString() });
  const storage = new StorageService(db, new ConfigService({ STORAGE_ROOT: carpeta, MAX_FILE_SIZE_MB: 10 }), { puedeLeer: async (_id, _archivo, usuario) => usuario?.administrador === true });
  const servicio = new PlantillasService(db, new AuditService(db), storage);
  const libro = new Workbook(); libro.addWorksheet('Formato').getCell('A1').value = 'Código institucional';
  const archivo = { originalname: 'formato.xlsx', buffer: Buffer.from(await libro.xlsx.writeBuffer()) };
  const cuerpo = { tipo: 'LAI', version: 'smoke-v1', codigoInstitucional: 'GIF-PR-003-FR-004', vigenteDesde: '2026-11-05T00:00:00Z' };
  const creada = await servicio.registrar(cuerpo, archivo, 'admin-smoke');
  assert.equal(creada.formato, 'XLSX');
  assert.equal((await servicio.listar('LAI')).length, 1);
  const descarga = await servicio.descargar(creada.id, { id: 'admin-smoke', administrador: true });
  assert.deepEqual(descarga.contenido, archivo.buffer);
  await assert.rejects(() => servicio.registrar(cuerpo, archivo, 'admin-smoke'), e => e.getStatus() === 409);
  assert.equal(await db.archivoAlmacenado.count(), 1);
  assert.equal(await db.auditoriaEvento.count({ where: { entidad: 'PlantillaDocumento' } }), 1);
  await assert.rejects(() => db.archivoAlmacenado.delete({ where: { id: creada.archivoId } }));
  console.log('Plantillas PostgreSQL: registro, listado, descarga exacta, duplicado, compensación, auditoría y FK correctos.');
 } finally {
  if (db) await db.$disconnect();
  await admin.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
  await admin.$disconnect();
  await rm(carpeta, { recursive: true, force: true });
 }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
