require('dotenv').config({ path: require('node:path').join(__dirname, '../.env') });
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const { tmpdir } = require('node:os');
const { join, resolve, dirname } = require('node:path');
const { spawnSync } = require('node:child_process');
const { PrismaClient } = require('@prisma/client');
const { Workbook } = require('exceljs');
const { ConfigService } = require('@nestjs/config');
const { StorageService } = require('../dist/platform/storage/storage.service');
const { PoliticaArchivoCosmosService } = require('../dist/platform/storage/politica-archivo-cosmos.service');
const { run, rutaSegura, sha256, exigirDentro, verificarRespaldo } = require('./backup-utils.cjs');
const backend = resolve(__dirname, '..');
const restoreScript = join(__dirname, 'restore-platform.cjs');
const backupScript = join(__dirname, 'backup-platform.cjs');
function rechazo(script, args, env, mensaje) {
  const r = spawnSync(process.execPath, [script, ...args], { env, cwd: backend, encoding: 'utf8', windowsHide: true });
  assert.notEqual(r.status, 0, 'La operación debía rechazarse');
  assert.match(r.stderr, mensaje);
}
async function main() {
  const inicio = Date.now();
  const baseUrl = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
  if (!baseUrl) throw new Error('Configure TEST_DATABASE_URL o DATABASE_URL');
  const schema = `restore_${randomUUID().replaceAll('-', '')}`;
  assert(/^restore_[a-f0-9]{32}$/.test(schema));
  const scoped = new URL(baseUrl); scoped.searchParams.set('schema', schema);
  const temp = fs.mkdtempSync(join(tmpdir(), 'inventarios-restore-'));
  assert.equal(dirname(resolve(temp)), resolve(tmpdir()));
  const storage = join(temp, 'originales');
  const recoveredRoot = join(temp, 'recuperados');
  const backups = join(temp, 'backups');
  const env = { ...process.env, DATABASE_URL: scoped.toString(), STORAGE_ROOT: storage, BACKUP_OUTPUT_ROOT: backups, BACKUP_QUIESCED: '1',
    RESTORE_DATABASE_URL: scoped.toString(), RESTORE_STORAGE_ROOT: recoveredRoot, RESTORE_QUIESCED: '1' };
  const admin = new PrismaClient({ datasourceUrl: baseUrl });
  let created = false;
  let client;
  try {
    await admin.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`); created = true;
    run(process.execPath, [require.resolve('prisma/build/index.js'), 'migrate', 'deploy'], env);
    run(process.execPath, [join(backend, 'prisma/seed.cjs')], env);
    client = new PrismaClient({ datasourceUrl: scoped.toString() });
    const servicio = new StorageService(client, new ConfigService({ STORAGE_ROOT: storage }), new PoliticaArchivoCosmosService(client));
    const actor = { id: 'control-restauracion', administrador: true, permisos: new Set(), aulas: new Set(), bodegas: new Set() };
    const imagen = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jH1sAAAAASUVORK5CYII=', 'base64');
    const libro = new Workbook(); libro.addWorksheet('Inventario').addRows([['Placa', 'Descripción'], ['REST-001', 'Equipo respaldado']]);
    const xlsx = Buffer.from(await libro.xlsx.writeBuffer());
    const foto = await servicio.guardar({ tipo: 'EVIDENCIA', autorId: actor.id, nombreOriginal: 'evidencia.png', contenido: imagen });
    const original = await servicio.guardar({ tipo: 'IMPORTACION', autorId: actor.id, nombreOriginal: 'inventario.xlsx', contenido: xlsx });
    const elemento = await client.elemento.create({ data: { nombre: 'Equipo respaldado', placa: 'REST-001', placaNormalizada: 'REST-001', estadoAdministrativo: 'VIGENTE', estadoOperativo: 'FUNCIONANDO', estadoObsolescencia: 'NO_DETERMINADA', estadoUbicacion: 'EN_UBICACION', estadoResponsabilidad: 'PENDIENTE' } });
    await client.evidencia.create({ data: { elementoId: elemento.id, referenciaAlmacenamiento: foto.id, archivoAlmacenadoId: foto.id, nombre: foto.nombreOriginal, mime: foto.mime, actorId: actor.id } });
    const profesor = await client.profesorResponsable.create({ data: { nombre: 'Responsable de control' } });
    const inventario = await client.inventarioProfesor.create({ data: { profesorResponsableId: profesor.id, version: 1, referenciaArchivo: original.id, archivoOriginalId: original.id, fechaFuente: new Date(), autorId: actor.id, filas: { create: { numeroFila: 2, placa: 'REST-001', placaNormalizada: 'REST-001', descripcionLiteral: elemento.nombre } } } });
    const trabajo = await client.trabajo.create({ data: { tipo: 'CONTROL_RESTAURACION', parametros: {}, autorId: actor.id, claveIdempotencia: randomUUID(), correlationId: randomUUID(), estado: 'COMPLETADO', progreso: 100, resultado: { procesados: 2 } } });
    const evento = await client.auditoriaEvento.create({ data: { actorId: actor.id, accion: 'CREATE', entidad: 'Elemento', entidadId: elemento.id, fuente: 'verify:restore', correlationId: schema } });
    rechazo(backupScript, [], { ...env, BACKUP_QUIESCED: '0' }, /BACKUP_QUIESCED/);
    run(process.execPath, [backupScript], env);
    const backup = join(backups, fs.readdirSync(backups)[0]);
    const { manifest, dump } = verificarRespaldo(backup);
    assert.equal(manifest.files.length, 2);
    rechazo(restoreScript, [backup], { ...env, RESTORE_QUIESCED: '0' }, /RESTORE_QUIESCED/);
    rechazo(restoreScript, [backup], { ...env, RESTORE_DATABASE_URL: '' }, /RESTORE_DATABASE_URL/);
    rechazo(restoreScript, [backup], env, /esquema destino ya existe/);
    assert(!fs.existsSync(recoveredRoot));
    // La corrupción se rechaza antes de crear esquema o almacenamiento.
    const dumpOriginal = fs.readFileSync(dump); fs.appendFileSync(dump, 'ALTERADO');
    rechazo(restoreScript, [backup], env, /Huella del respaldo PostgreSQL/); fs.writeFileSync(dump, dumpOriginal);
    const copiaArchivo = rutaSegura(join(backup, 'storage'), manifest.files[0].rutaLogica);
    const contenidoOriginal = fs.readFileSync(copiaArchivo); fs.writeFileSync(copiaArchivo, 'ALTERADO');
    rechazo(restoreScript, [backup], env, /Archivo de respaldo/); fs.writeFileSync(copiaArchivo, contenidoOriginal);
    const ausente = copiaArchivo + '.apartado'; fs.renameSync(copiaArchivo, ausente);
    rechazo(restoreScript, [backup], env, /ENOENT/); fs.renameSync(ausente, copiaArchivo);
    const manifestPath = join(backup, 'manifest.json');
    const manifiestoOriginal = fs.readFileSync(manifestPath);
    const alterado = JSON.parse(manifiestoOriginal); alterado.files[0].rutaLogica = '../fuera';
    fs.writeFileSync(manifestPath, JSON.stringify(alterado));
    rechazo(restoreScript, [backup], env, /Ruta lógica inválida/); fs.writeFileSync(manifestPath, manifiestoOriginal);
    assert(!fs.existsSync(recoveredRoot));
    // Cambios posteriores al respaldo simulan la pérdida que debe revertirse.
    await client.elemento.update({ where: { id: elemento.id }, data: { nombre: 'Cambio posterior' } });
    await client.permisoAplicacion.create({ data: { codigo: 'CAMBIO_POSTERIOR', descripcion: 'No debe restaurarse' } });
    const metadata = await client.archivoAlmacenado.findMany();
    fs.writeFileSync(rutaSegura(storage, metadata[0].rutaLogica), 'CONTENIDO POSTERIOR');
    const anteriores = fs.readdirSync(backups).length;
    rechazo(backupScript, [], env, /Archivo original/);
    assert.equal(fs.readdirSync(backups).length, anteriores, 'Debe eliminarse solo la copia incompleta recién creada');
    await client.$disconnect(); client = undefined;
    // Solo se elimina el esquema aleatorio que este mismo verificador creó.
    assert(/^restore_[a-f0-9]{32}$/.test(schema));
    await admin.$executeRawUnsafe(`DROP SCHEMA "${schema}" CASCADE`);
    fs.mkdirSync(recoveredRoot);
    rechazo(restoreScript, [backup], env, /directorio destino ya existe/);
    exigirDentro(temp, recoveredRoot); fs.rmdirSync(recoveredRoot);
    run(process.execPath, [restoreScript, backup], env);
    client = new PrismaClient({ datasourceUrl: scoped.toString() });
    assert.equal((await client.elemento.findUniqueOrThrow({ where: { id: elemento.id } })).nombre, 'Equipo respaldado');
    assert.equal(await client.permisoAplicacion.count(), 20);
    assert.equal(await client.permisoAplicacion.count({ where: { codigo: 'CAMBIO_POSTERIOR' } }), 0);
    const migraciones = await client.$queryRaw`SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL`;
    assert.equal(migraciones.length, fs.readdirSync(join(backend, 'prisma/migrations'), { withFileTypes: true }).filter(d => d.isDirectory()).length);
    assert.deepEqual((await client.trabajo.findUniqueOrThrow({ where: { id: trabajo.id } })).resultado, { procesados: 2 });
    const evidencia = await client.evidencia.findFirstOrThrow({ where: { elementoId: elemento.id }, include: { archivoAlmacenado: true } });
    assert.equal(evidencia.archivoAlmacenado.id, foto.id);
    assert.equal((await client.inventarioProfesor.findUniqueOrThrow({ where: { id: inventario.id }, include: { archivoOriginal: true } })).archivoOriginal.id, original.id);
    const restoredStorage = new StorageService(client, new ConfigService({ STORAGE_ROOT: recoveredRoot }), new PoliticaArchivoCosmosService(client));
    for (const [file, contenido] of [[foto, imagen], [original, xlsx]]) {
      const recuperado = await restoredStorage.leer(file.id, actor.id, actor);
      assert.deepEqual(recuperado.contenido, contenido); assert.equal(sha256(recuperado.contenido), file.sha256);
    }
    await assert.rejects(() => client.archivoAlmacenado.delete({ where: { id: foto.id } }), error => error.code === 'P2003' || /23001/.test(error.message));
    await assert.rejects(() => client.auditoriaEvento.update({ where: { id: evento.id }, data: { fuente: 'ALTERADA' } }), error => /55000|auditoría es inmutable/i.test(error.message));
    await assert.rejects(() => client.auditoriaEvento.delete({ where: { id: evento.id } }), error => /55000|auditoría es inmutable/i.test(error.message));
    rechazo(restoreScript, [backup], env, /directorio destino ya existe/);
    const evidenceRoot = join(backend, '.temp/restore-qa'); fs.mkdirSync(evidenceRoot, { recursive: true });
    fs.writeFileSync(join(evidenceRoot, 'resultado.json'), JSON.stringify({ fecha: new Date().toISOString(), migraciones: migraciones.length, permisos: 20, archivos: manifest.files.length,
      verificado: ['Restauración PostgreSQL y almacenamiento del mismo corte', 'Cambios posteriores ausentes', 'Lectura real por StorageService', 'Referencias FK y auditoría inmutable', 'Trabajo.resultado conservado', 'Rechazo de destinos existentes, dump/binario corrupto, archivo ausente y ruta inválida'], duracionMs: Date.now()-inicio,
      alcance: 'Esquema y archivos sintéticos temporales; sin sobrescribir la base operativa' }, null, 2));
    console.log(`Restauración conjunta correcta: ${migraciones.length} migraciones, 20 permisos, 2 binarios exactos, asociaciones, resultado de trabajo y auditoría. Rechazos preventivos correctos. Evidencia: .temp/restore-qa/resultado.json`);
  } finally {
    if (client) await client.$disconnect();
    if (created) { assert(/^restore_[a-f0-9]{32}$/.test(schema)); await admin.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`); }
    await admin.$disconnect();
    assert.equal(dirname(resolve(temp)), resolve(tmpdir())); fs.rmSync(temp, { recursive: true, force: true });
  }
}
main().catch(error => { console.error(error.stack); process.exitCode = 1; });
