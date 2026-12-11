// Ejecuta las pruebas de persistencia en un esquema temporal independiente.
require('dotenv').config();
const { randomUUID } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { PrismaClient } = require('@prisma/client');

async function main() {
  const baseUrl = process.env.TEST_DATABASE_URL;
  if (!baseUrl || process.env.TEST_DATABASE_CONFIRMED !== 'true') {
    throw new Error('Configure TEST_DATABASE_URL y TEST_DATABASE_CONFIRMED=true para una base exclusiva de pruebas.');
  }
  const base = new URL(baseUrl);
  const appUrl = process.env.DATABASE_URL ? new URL(process.env.DATABASE_URL) : null;
  if (!/(?:^|[_-])(test|prueba|testing)(?:$|[_-])/i.test(decodeURIComponent(base.pathname.slice(1)))) {
    throw new Error('La base de TEST_DATABASE_URL debe identificarse explícitamente como de pruebas.');
  }
  if (appUrl && base.host === appUrl.host && base.pathname === appUrl.pathname) {
    throw new Error('TEST_DATABASE_URL no puede apuntar a la misma base que DATABASE_URL.');
  }
  const schema = `test_activos_${randomUUID().replaceAll('-', '')}`;
  const url = new URL(baseUrl);
  const admin = new PrismaClient({ datasourceUrl: baseUrl });
  let created = false;
  try {
    await admin.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`);
    created = true;
    url.searchParams.set('schema', schema);
    const env = { ...process.env, DATABASE_URL: url.toString(), TEST_DATABASE_URL: url.toString(),
      ...(process.argv.includes('--bodega-concurrencia') ? { TEST_BODEGA_DB_E2E: '1' } : {}) };
    const migration = spawnSync(process.execPath, [require.resolve('prisma/build/index.js'), 'migrate', 'deploy'], {
      cwd: process.cwd(), env, encoding: 'utf8',
    });
    if (migration.status !== 0) throw new Error(migration.stderr || migration.stdout || 'Falló migrate deploy');
    const rutas = process.argv.includes('--soporte-historico')
      ? ['test/activos/solicitudes-soporte.db.e2e-spec.ts']
      : process.argv.includes('--baja-historica')
      ? ['test/activos/solicitudes-baja.db.e2e-spec.ts']
      : process.argv.includes('--ubicacion-pendiente')
      ? ['test/activos/ubicacion-pendiente.db.e2e-spec.ts']
      : process.argv.includes('--lai-historico')
      ? ['test/activos/importacion-lai.db.e2e-spec.ts']
      : process.argv.includes('--grupos-catalogo')
      ? ['test/activos/catalogo-grupos.db.e2e-spec.ts']
      : process.argv.includes('--ubicaciones-tipo')
      ? ['test/activos/ubicaciones-tipo.db.e2e-spec.ts']
      : process.argv.includes('--bodega-concurrencia')
      ? ['test/modulos-paralelos/bodega.concurrencia.db.e2e-spec.ts']
      : process.argv.includes('--auth-rf012')
      ? ['test/activos/autorizacion-rf012.db.e2e-spec.ts']
      : ['test/activos/modelo-minimo.db.e2e-spec.ts',
        'test/activos/elementos.db.e2e-spec.ts', 'test/activos/elementos.concurrencia.e2e-spec.ts'];
    const tests = spawnSync(process.execPath, [
      '--experimental-vm-modules', require.resolve('jest/bin/jest'), '--config', './test/jest-e2e.json',
      '--runInBand', '--no-cache', '--runTestsByPath', ...rutas,
    ], { cwd: process.cwd(), env, encoding: 'utf8' });
    process.stdout.write(tests.stdout);
    process.stderr.write(tests.stderr);
    if (tests.status !== 0) throw new Error('Fallaron las pruebas E2E con PostgreSQL.');
  } finally {
    if (created) await admin.$executeRawUnsafe(`DROP SCHEMA "${schema}" CASCADE`);
    await admin.$disconnect();
  }
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
