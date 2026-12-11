// Reconstruye la base anterior a Evidencia en un esquema temporal, con datos históricos.
require('dotenv').config();
const { randomUUID } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { mkdtempSync, writeFileSync, unlinkSync, rmdirSync, readdirSync, readFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { PrismaClient } = require('@prisma/client');

async function main() {
  const baseUrl = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
  if (!baseUrl) throw new Error('Configure TEST_DATABASE_URL o DATABASE_URL');
  const schema = `test_migracion_${randomUUID().replaceAll('-', '')}`;
  const admin = new PrismaClient({ datasourceUrl: baseUrl });
  const url = new URL(baseUrl); url.searchParams.set('schema', schema);
  const carpeta = mkdtempSync(join(tmpdir(), 'migracion-nucleo-'));
  const archivoSql = join(carpeta, 'migraciones.sql');
  const dir = join(process.cwd(), 'prisma', 'migrations');
  const migraciones = readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  const ejecutar = (nombres) => {
    writeFileSync(archivoSql, nombres.map((nombre) => readFileSync(join(dir, nombre, 'migration.sql'), 'utf8')).join('\n'));
    const proceso = spawnSync(process.execPath, [require.resolve('prisma/build/index.js'), 'db', 'execute', '--schema', 'prisma/schema.prisma', '--file', archivoSql], {
      cwd: process.cwd(), env: { ...process.env, DATABASE_URL: url.toString() }, encoding: 'utf8',
    });
    if (proceso.status !== 0) throw new Error(proceso.stderr || proceso.stdout || 'Falló aplicación de SQL');
  };
  let creado = false;
  try {
    await admin.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`); creado = true;
    const indice = migraciones.indexOf('20261027060000_evidencia_archivo');
    const indiceHistorial = migraciones.indexOf('20261027090000_secuencia_historial');
    if (indice < 0 || indiceHistorial <= indice) throw new Error('No se encontraron migraciones esperadas');
    ejecutar(migraciones.slice(0, indice));
    const db = new PrismaClient({ datasourceUrl: url.toString() });
    try {
      const ubicacion = randomUUID(); const elemento = randomUUID(); const archivo = randomUUID(); const otroTipo = randomUUID();
      await db.$executeRaw`INSERT INTO "Ubicacion" (id,nombre,tipo,"actualizadoEn") VALUES (${ubicacion}::uuid,'Aula histórica','AULA',now())`;
      await db.$executeRaw`INSERT INTO "Elemento" (id,nombre,"estadoAdministrativo","estadoOperativo","estadoObsolescencia","estadoUbicacion","estadoResponsabilidad","ubicacionActualId","actualizadoEn") VALUES (${elemento}::uuid,'Elemento histórico','VIGENTE','NO_VERIFICADO','NO_DETERMINADA','EN_UBICACION','PENDIENTE',${ubicacion}::uuid,now())`;
      for (const [id, tipo] of [[archivo, 'EVIDENCIA'], [otroTipo, 'FOTOGRAFIA']]) {
        await db.$executeRaw`INSERT INTO "ArchivoAlmacenado" (id,tipo,"nombreOriginal",mime,extension,"tamanoBytes",sha256,"rutaLogica","autorId") VALUES (${id}::uuid,${tipo}::"TipoArchivo",'foto.png','image/png','.png',1,${'a'.repeat(64)},${`prueba/${id}`},'prueba')`;
      }
      const evidencias = [archivo, randomUUID(), otroTipo, 'ruta-no-uuid'];
      for (const referencia of evidencias) {
        const id = randomUUID();
        await db.$executeRaw`INSERT INTO "Evidencia" (id,"elementoId","referenciaAlmacenamiento",nombre,mime,"actorId","creadoEn") VALUES (${id}::uuid,${elemento}::uuid,${referencia},'foto.png','image/png','prueba','2020-01-01T00:00:00Z')`;
      }
      const obs = randomUUID();
      await db.$executeRaw`INSERT INTO "Observacion" (id,"elementoId",texto,"actorId","creadoEn") VALUES (${obs}::uuid,${elemento}::uuid,'Antigua','prueba','2019-01-01T00:00:00Z')`;
      let nuloRechazado = false;
      try { await db.$executeRaw`INSERT INTO "Evidencia" (id,"elementoId","referenciaAlmacenamiento",nombre,mime,"actorId") VALUES (${randomUUID()}::uuid,${elemento}::uuid,NULL,'x','image/png','prueba')`; } catch (error) { nuloRechazado = error.meta?.code === '23502'; }
      if (!nuloRechazado) throw new Error('La columna anterior permitía referencias nulas inesperadamente');
      ejecutar(migraciones.slice(indice, indiceHistorial + 1));
      const filas = await db.$queryRaw`SELECT "referenciaAlmacenamiento", "archivoAlmacenadoId" FROM "Evidencia" WHERE "elementoId" = ${elemento}::uuid`;
      if (filas.length !== 4 || filas.find((f) => f.referenciaAlmacenamiento === archivo)?.archivoAlmacenadoId !== archivo ||
          filas.filter((f) => f.referenciaAlmacenamiento !== archivo).some((f) => f.archivoAlmacenadoId !== null)) throw new Error('La migración alteró o vinculó incorrectamente evidencias antiguas');
      const historia = await db.$queryRaw`SELECT "secuencia", "tipo", "eventoId" FROM "RegistroHistorialElemento" WHERE "elementoId" = ${elemento}::uuid ORDER BY "secuencia"`;
      if (historia.length !== 5 || historia.some((h, i) => h.secuencia !== i + 1) || historia[0].eventoId !== obs) throw new Error('El relleno del historial no es consecutivo o no respetó fechas');
      const empatados = historia.slice(1).map((h) => h.eventoId);
      if (empatados.join(',') !== [...empatados].sort().join(',')) throw new Error('El relleno no ordenó los empates por ID');
      try { await db.$transaction(async (tx) => {
        await tx.$executeRaw`INSERT INTO "Observacion" (id,"elementoId",texto,"actorId") VALUES (${randomUUID()}::uuid,${elemento}::uuid,'Rollback','prueba')`;
        throw new Error('ROLLBACK_ESPERADO');
      }); } catch (error) { if (error.message !== 'ROLLBACK_ESPERADO') throw error; }
      await db.$executeRaw`INSERT INTO "Observacion" (id,"elementoId",texto,"actorId") VALUES (${randomUUID()}::uuid,${elemento}::uuid,'Nueva','prueba')`;
      const [ultimo] = await db.$queryRaw`SELECT MAX("secuencia") AS maximo, COUNT(*)::int AS total FROM "RegistroHistorialElemento" WHERE "elementoId" = ${elemento}::uuid`;
      if (ultimo.maximo !== 6 || ultimo.total !== 6) throw new Error('Rollback dejó huecos en la secuencia');
      console.log('Migración poblada verificada: 4 evidencias conservadas, vínculo válido y 3 sin vínculo; 6 eventos consecutivos tras rollback.');
      console.log('La referencia NULL se rechaza: la columna histórica era NOT NULL.');
    } finally { await db.$disconnect(); }
  } finally {
    if (creado) await admin.$executeRawUnsafe(`DROP SCHEMA "${schema}" CASCADE`);
    await admin.$disconnect();
    try { unlinkSync(archivoSql); } catch { /* el archivo puede no haberse creado */ }
    rmdirSync(carpeta);
  }
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
