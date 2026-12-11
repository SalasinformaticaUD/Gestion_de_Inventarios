require('dotenv').config({ path: require('node:path').join(__dirname, '../.env') });
const fs = require('node:fs');
const { resolve, join, dirname } = require('node:path');
const { PrismaClient } = require('@prisma/client');
const { isDeepStrictEqual } = require('node:util');
const { postgresTool, run, postgresEnv, exigirDentro, rutaSegura, sha256, leerRegular, verificarRespaldo } = require('./backup-utils.cjs');

async function main() {
  if (process.env.RESTORE_QUIESCED !== '1') throw new Error('Mantenga API, workers y escrituras detenidos y configure RESTORE_QUIESCED=1');
  if (!process.argv[2] || !process.env.RESTORE_DATABASE_URL || !process.env.RESTORE_STORAGE_ROOT) throw new Error('Indique directorio de respaldo, RESTORE_DATABASE_URL y RESTORE_STORAGE_ROOT explícitos');
  const { manifest, dump, root } = verificarRespaldo(process.argv[2]);
  const url = new URL(process.env.RESTORE_DATABASE_URL);
  if (url.searchParams.has('schema') && url.searchParams.get('schema') !== manifest.schema) throw new Error('El esquema destino debe coincidir con el del respaldo');
  url.searchParams.set('schema', manifest.schema);
  const storage = resolve(process.env.RESTORE_STORAGE_ROOT);
  if (fs.existsSync(storage)) throw new Error('El directorio destino ya existe; no se sobrescriben archivos');
  // No publicar dentro del propio respaldo ni sustituir uno de sus ancestros.
  exigirDentro(dirname(storage), storage);
  const { relative, isAbsolute, sep } = require('node:path');
  const intersecta = (a,b) => { const r = relative(a,b); return !r || (r !== '..' && !r.startsWith(`..${sep}`) && !isAbsolute(r)); };
  if (intersecta(root,storage) || intersecta(storage,root)) throw new Error('El almacenamiento destino debe estar separado del respaldo');
  const client = new PrismaClient({ datasourceUrl: url.toString() });
  let stage;
  try {
    const [existente] = await client.$queryRaw`SELECT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = ${manifest.schema}) AS existe`;
    if (existente.existe) throw new Error('El esquema destino ya existe; no se restaura sobre datos existentes');
    run(postgresTool('pg_restore'), ['--list', dump], postgresEnv(url.toString()));
    fs.mkdirSync(dirname(storage), { recursive: true, mode: 0o700 });
    stage = fs.mkdtempSync(join(dirname(storage), '.restore-stage-'));
    exigirDentro(dirname(storage), stage);
    for (const file of manifest.files) {
      const target = rutaSegura(stage, file.rutaLogica);
      fs.mkdirSync(dirname(target), { recursive: true, mode: 0o700 });
      fs.copyFileSync(rutaSegura(join(root, 'storage'), file.rutaLogica), target, fs.constants.COPYFILE_EXCL);
      const contenido = leerRegular(target);
      if (contenido.length !== file.tamanoBytes || sha256(contenido) !== file.sha256) throw new Error('La copia de restauración no coincide con el respaldo');
    }
    run(postgresTool('pg_restore'), ['--exit-on-error', '--single-transaction', '--no-owner', '--no-privileges', '--dbname', postgresEnv(url.toString()).PGDATABASE, dump], postgresEnv(url.toString()));
    const actual = await client.archivoAlmacenado.findMany({ select: { id: true, rutaLogica: true, tamanoBytes: true, sha256: true }, orderBy: { id: 'asc' } });
    if (!isDeepStrictEqual(actual, manifest.files.slice().sort((a,b) => a.id.localeCompare(b.id)))) throw new Error('Los metadatos restaurados no coinciden con el manifiesto; mantenga el destino fuera de servicio');
    if (fs.existsSync(storage)) throw new Error('El destino apareció durante la restauración; mantenga el destino fuera de servicio');
    fs.renameSync(stage, storage); stage = undefined;
    console.log(`Restauración conjunta verificada: esquema ${manifest.schema}, ${actual.length} archivos en ${storage}`);
  } finally {
    await client.$disconnect();
    if (stage) { exigirDentro(dirname(storage), stage); fs.rmSync(stage, { recursive: true, force: true }); }
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
