require('dotenv').config();
const { randomUUID } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { PrismaClient } = require('@prisma/client');

async function main() {
  const baseUrl = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
  if (!baseUrl) throw new Error('Configure TEST_DATABASE_URL o DATABASE_URL');
  const schema = `test_platform_${randomUUID().replaceAll('-', '')}`;
  const url = new URL(baseUrl);
  const admin = new PrismaClient({ datasourceUrl: baseUrl });
  let created = false;
  try {
    await admin.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`);
    created = true;
    url.searchParams.set('schema', schema);
    const env = { ...process.env, DATABASE_URL: url.toString(), TEST_DATABASE_URL: url.toString() };
    const migration = spawnSync(process.execPath, [require.resolve('prisma/build/index.js'), 'migrate', 'deploy'], {
      cwd: process.cwd(), env, encoding: 'utf8',
    });
    if (migration.status !== 0) throw new Error(migration.stderr || migration.stdout || 'Falló migrate deploy');
    const tests = spawnSync(process.execPath, [
      '--experimental-vm-modules', require.resolve('jest/bin/jest'), '--config', './test/jest-e2e.json',
      '--runInBand', '--runTestsByPath', 'test/platform/transaccion-modulos.db.e2e-spec.ts',
      'test/platform/notificaciones.db.e2e-spec.ts',
      'test/platform/alertas.db.e2e-spec.ts',
      'test/platform/jobs.db.e2e-spec.ts',
    ], { cwd: process.cwd(), env, encoding: 'utf8' });
    process.stdout.write(tests.stdout);
    process.stderr.write(tests.stderr);
    if (tests.status !== 0) throw new Error('Falló la prueba transaccional entre módulos');
  } finally {
    if (created) await admin.$executeRawUnsafe(`DROP SCHEMA "${schema}" CASCADE`);
    await admin.$disconnect();
  }
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
