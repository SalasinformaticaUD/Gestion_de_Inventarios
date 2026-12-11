require('dotenv').config({ path: require('node:path').join(__dirname, '../.env') });
const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const { resolve, join, dirname } = require('node:path');
const { isDeepStrictEqual } = require('node:util');
const { PrismaClient } = require('@prisma/client');
const { postgresTool, run, postgresEnv, schemaValido, exigirDentro, rutaSegura, sha256, leerRegular, verificarRespaldo } = require('./backup-utils.cjs');

async function main() {
  if (process.env.BACKUP_QUIESCED !== '1') throw new Error('Detenga API, workers y escrituras antes de configurar BACKUP_QUIESCED=1');
  const url = new URL(process.env.DATABASE_URL);
  const schema = schemaValido(url.searchParams.get('schema') || 'public');
  const root = resolve(process.env.STORAGE_ROOT || join(__dirname, '../storage'));
  const outputRoot = resolve(process.env.BACKUP_OUTPUT_ROOT || join(__dirname, '../.temp'));
  fs.mkdirSync(outputRoot, { recursive: true, mode: 0o700 });
  const destination = join(outputRoot, `platform-backup-${randomUUID()}`);
  exigirDentro(outputRoot, destination);
  fs.mkdirSync(destination, { mode: 0o700 });
  const client = new PrismaClient({ datasourceUrl: url.toString() });
  const select = { id: true, rutaLogica: true, tamanoBytes: true, sha256: true };
  try {
    fs.mkdirSync(join(destination, 'storage'), { mode: 0o700 });
    const records = await client.archivoAlmacenado.findMany({ select, orderBy: { id: 'asc' } });
    for (const record of records) {
      const data = leerRegular(rutaSegura(root, record.rutaLogica));
      if (data.length !== record.tamanoBytes || sha256(data) !== record.sha256) throw new Error('Archivo original ausente o incongruente');
      const target = rutaSegura(join(destination, 'storage'), record.rutaLogica);
      fs.mkdirSync(dirname(target), { recursive: true, mode: 0o700 });
      fs.writeFileSync(target, data, { flag: 'wx', mode: 0o600 });
    }
    const dump = join(destination, 'database.dump');
    const env = postgresEnv(url.toString());
    run(postgresTool('pg_dump'), ['--format=custom', '--no-owner', '--no-privileges', `--schema=${schema}`, '--file', dump], env);
    run(postgresTool('pg_restore'), ['--list', dump], env);
    const actuales = await client.archivoAlmacenado.findMany({ select, orderBy: { id: 'asc' } });
    if (!isDeepStrictEqual(actuales, records)) throw new Error('Los metadatos cambiaron durante el respaldo; mantenga las escrituras detenidas');
    fs.writeFileSync(join(destination, 'manifest.json'), JSON.stringify({ formatVersion: 1, createdAt: new Date().toISOString(), schema,
      files: records, databaseSha256: sha256(leerRegular(dump)) }, null, 2), { flag: 'wx', mode: 0o600 });
    verificarRespaldo(destination);
    console.log(`Respaldo conjunto verificado: ${destination} (${records.length} archivos)`);
  } catch (error) {
    exigirDentro(outputRoot, destination);
    fs.rmSync(destination, { recursive: true, force: true });
    throw error;
  } finally { await client.$disconnect(); }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
