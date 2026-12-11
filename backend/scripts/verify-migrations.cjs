// Ejecuta todas las migraciones en un esquema temporal de la base configurada.
// Nunca modifica ni elimina el esquema public.
require('dotenv').config({ path: require('node:path').join(__dirname, '../.env') });
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { readdirSync } = require('node:fs');
const { join } = require('node:path');
const { PrismaClient } = require('@prisma/client');
const backendRoot = join(__dirname, '..');
const permissions = require('../prisma/permissions.json');

async function main() {
  const schema = `verify_${randomUUID().replaceAll('-', '')}`;
  const url = new URL(process.env.TEST_DATABASE_URL || process.env.DATABASE_URL);
  const admin = new PrismaClient({ datasourceUrl: url.toString() });
  let created = false;
  try {
    await admin.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`);
    created = true;
    url.searchParams.set('schema', schema);
    const prismaCli = require.resolve('prisma/build/index.js');
    const result = spawnSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
      cwd: backendRoot,
      env: { ...process.env, DATABASE_URL: url.toString() },
      encoding: 'utf8',
    });
    if (result.status !== 0) throw new Error(result.stderr || result.stdout || 'Falló migrate deploy');
    const verifier = new PrismaClient({ datasources: { db: { url: url.toString() } } });
    try {
      const migrations = await verifier.$queryRaw`SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL`;
      const expectedNames = readdirSync(join(backendRoot, 'prisma', 'migrations'), { withFileTypes: true })
        .filter((item) => item.isDirectory()).map(item => item.name).sort();
      const expected = expectedNames.length;
      assert.deepEqual(migrations.map(m => m.migration_name).sort(), expectedNames);
      const incomplete = await verifier.$queryRaw`SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NULL AND rolled_back_at IS NULL`;
      assert.equal(incomplete.length, 0);
      if (migrations.length !== expected) throw new Error(`Se esperaban ${expected} migraciones; hay ${migrations.length}`);
      const seed = join(backendRoot, 'prisma', 'seed.cjs');
      let catalogoAnterior;
      for (let attempt = 0; attempt < 2; attempt++) {
        const result = spawnSync(process.execPath, [seed], {
          cwd: backendRoot, env: { ...process.env, DATABASE_URL: url.toString() }, encoding: 'utf8',
        });
        if (result.status !== 0) throw new Error(result.stderr || result.stdout || 'Falló el seed');
        const catalogo = await verifier.permisoAplicacion.findMany({ orderBy: { codigo: 'asc' } });
        assert.deepEqual(catalogo.map(({ codigo, descripcion }) => ({ codigo, descripcion })), permissions.slice().sort((a,b) => a.codigo.localeCompare(b.codigo)));
        if (catalogoAnterior) assert.deepEqual(catalogo, catalogoAnterior, 'Seed alteró identidad, fecha o contenido');
        catalogoAnterior = catalogo;
      }
      const seededCount = await verifier.permisoAplicacion.count();
      if (seededCount !== permissions.length) throw new Error(`El seed no es idempotente: ${seededCount} registros`);
      const tablas = await verifier.$queryRaw`SELECT tablename FROM pg_tables WHERE schemaname = ${schema} AND tablename NOT IN ('_prisma_migrations', 'PermisoAplicacion')`;
      for (const { tablename } of tablas) {
        assert(/^[A-Za-z][A-Za-z0-9_]*$/.test(tablename));
        const [conteo] = await verifier.$queryRawUnsafe(`SELECT COUNT(*)::int AS cantidad FROM "${schema}"."${tablename}"`);
        assert.equal(conteo.cantidad, 0, `El seed creó datos de negocio en ${tablename}`);
      }
      const repeticion = spawnSync(process.execPath, [prismaCli, 'migrate', 'deploy'], { cwd: backendRoot, env: { ...process.env, DATABASE_URL: url.toString() }, encoding: 'utf8' });
      assert.equal(repeticion.status, 0, repeticion.stderr || 'Falló segunda ejecución migrate deploy');
      assert.equal((await verifier.$queryRaw`SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL`).length, expected);
      console.log(`Catálogo exacto, fechas estables y ${tablas.length} tablas de negocio vacías verificados; migrate deploy repetible.`);
      try {
        await verifier.$transaction(async (tx) => {
          await tx.ubicacion.create({ data: { nombre: 'Prueba de rollback', tipo: 'AULA' } });
          throw new Error('ROLLBACK_ESPERADO');
        });
      } catch (error) {
        if (error.message !== 'ROLLBACK_ESPERADO') throw error;
      }
      if (await verifier.ubicacion.count() !== 0) throw new Error('La transacción no revirtió la escritura');
      const audit = await verifier.auditoriaEvento.create({ data: {
        actorId: 'prueba', accion: 'CREATE', entidad: 'Verificacion', entidadId: 'prueba',
        fuente: 'verify:migrations', correlationId: schema,
      } });
      for (const action of [
        () => verifier.auditoriaEvento.update({ where: { id: audit.id }, data: { fuente: 'alterada' } }),
        () => verifier.auditoriaEvento.delete({ where: { id: audit.id } }),
      ]) {
        let rejected = false;
        try { await action(); } catch { rejected = true; }
        if (!rejected) throw new Error('La auditoría permitió modificación o borrado');
      }
      console.log(`Migraciones aplicadas desde esquema vacío: ${migrations.length}`);
      console.log(`Seed idempotente verificado: ${seededCount} permisos`);
      console.log('Rollback transaccional verificado');
      console.log('Inmutabilidad de auditoría verificada');
    } finally {
      await verifier.$disconnect();
    }
  } finally {
    if (created) await admin.$executeRawUnsafe(`DROP SCHEMA "${schema}" CASCADE`);
    await admin.$disconnect();
  }
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
