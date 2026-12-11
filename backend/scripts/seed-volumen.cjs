// Piloto aislado: crea y elimina un esquema temporal; nunca inserta en public.
require('dotenv').config();
const { randomUUID } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { performance } = require('node:perf_hooks');
const { PrismaClient } = require('@prisma/client');
const { ElementosService } = require('../dist/modules/activos/elementos/elementos.service.js');
const { AuditService } = require('../dist/platform/audit/audit.service.js');
const { AlertasService } = require('../dist/platform/alertas/alertas.service.js');
const { ConciliacionService } = require('../dist/modules/activos/conciliacion/conciliacion.service.js');
const { InventariosProfesoresService } = require('../dist/modules/activos/inventarios-profesores/inventarios-profesores.service.js');
const { HojasVidaService } = require('../dist/modules/activos/hojas-vida/hojas-vida.service.js');
const { LaiService } = require('../dist/modules/activos/lai/lai.service.js');
const { UbicacionesService } = require('../dist/modules/activos/ubicaciones/ubicaciones.service.js');

async function main() {
  const grande = process.argv.includes('--grande');
  const totalElementos = grande ? 100000 : 10000;
  const totalUbicaciones = grande ? 500 : 50;
  const muestras = 30;
  const baseUrl = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
  if (!baseUrl) throw new Error('Configure TEST_DATABASE_URL o DATABASE_URL.');
  const schema = `volumen_activos_${randomUUID().replaceAll('-', '')}`;
  const url = new URL(baseUrl);
  const admin = new PrismaClient({ datasourceUrl: baseUrl });
  let created = false;
  try {
    await admin.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`);
    created = true;
    url.searchParams.set('schema', schema);
    const migration = spawnSync(process.execPath, [require.resolve('prisma/build/index.js'), 'migrate', 'deploy'], {
      cwd: process.cwd(), env: { ...process.env, DATABASE_URL: url.toString() }, encoding: 'utf8',
    });
    if (migration.status !== 0) throw new Error(migration.stderr || migration.stdout || 'Falló migrate deploy');
    const db = new PrismaClient({ datasourceUrl: url.toString(), log: [{ emit: 'event', level: 'query' }] });
    let perfilActivo = false;
    let capturarListado = false;
    const capturas = [];
    const perfil = { consultas: 0, sqlMs: 0, transacciones: 0, bloqueos: 0, reversiones: 0, candidatos: 0, porTipo: {} };
    db.$on('query', (evento) => {
      if (!perfilActivo) return;
      perfil.consultas++;
      perfil.sqlMs += evento.duration;
      if (/^\s*BEGIN/i.test(evento.query)) perfil.transacciones++;
      if (/FOR UPDATE/i.test(evento.query)) perfil.bloqueos++;
      if (/^\s*ROLLBACK/i.test(evento.query)) perfil.reversiones++;
      if (/FROM\s+[^\s]*"FilaInventarioProfesor"/i.test(evento.query)) perfil.candidatos++;
      const tipo = /^\s*(SELECT|INSERT|UPDATE|DELETE|BEGIN|COMMIT|ROLLBACK)/i.exec(evento.query)?.[1]?.toUpperCase() || 'OTRO';
      perfil.porTipo[tipo] = (perfil.porTipo[tipo] || 0) + 1;
    });
    db.$on('query', (evento) => {
      if (capturarListado && /^\s*SELECT/i.test(evento.query)) capturas.push({ sql: evento.query, parametros: JSON.parse(evento.params) });
    });
    try {
      const locations = Array.from({ length: totalUbicaciones }, (_, i) => ({
        id: randomUUID(), nombre: `Aula piloto ${i + 1}`, tipo: 'AULA',
      }));
      await db.ubicacion.createMany({ data: locations });
      const estados = ['FUNCIONANDO', 'FUNCIONANDO_CON_NOVEDAD', 'DANADO', 'EN_MANTENIMIENTO', 'NO_VERIFICADO', 'NO_REPARABLE'];
      const desde = new Date('2020-01-01T00:00:00Z');
      const hasta = new Date('2021-01-01T00:00:00Z');
      const profesores = Array.from({ length: 50 }, (_, i) => ({ id: randomUUID(), nombre: `Profesor piloto ${i}` }));
      const inventarios = profesores.map((p) => ({ id: randomUUID(), profesorResponsableId: p.id, version: 1,
        referenciaArchivo: 'piloto-sintetico', fechaFuente: desde, fechaCarga: desde, autorId: 'piloto' }));
      await db.profesorResponsable.createMany({ data: profesores });
      await db.inventarioProfesor.createMany({ data: inventarios });
      let elementoHistoria;
      for (let inicio = 0; inicio < totalElementos; inicio += 1000) {
        const data = Array.from({ length: 1000 }, (_, n) => {
          const i = inicio + n;
          const baja = Math.floor(i / totalUbicaciones) % 5 === 0;
          const placa = i % 3 === 0 ? null : `PILOTO${String(i).padStart(6, '0')}`;
          return {
            id: randomUUID(), nombre: `Piloto Equipo ${i}`, placa, placaNormalizada: placa,
            ubicacionActualId: locations[i % totalUbicaciones].id,
            estadoAdministrativo: baja ? 'DADO_DE_BAJA' : 'VIGENTE',
            estadoOperativo: estados[Math.floor(i / totalUbicaciones) % estados.length],
            estadoObsolescencia: 'NO_DETERMINADA', estadoUbicacion: 'EN_UBICACION',
            estadoResponsabilidad: 'PENDIENTE', vigenteDesde: desde, vigenteHasta: baja ? hasta : null,
          };
        });
        await db.elemento.createMany({ data });
        const ubicaciones = data.map((e) => ({ elementoId: e.id, ubicacionId: e.ubicacionActualId,
          fuente: 'PILOTO', fuenteId: 'piloto', actorId: 'piloto', vigenteDesde: desde, vigenteHasta: e.vigenteHasta }));
        await db.asignacionUbicacion.createMany({ data: ubicaciones });
        const responsables = data.filter((e) => e.vigenteHasta === null).map((e, n) => {
          const indice = inicio + data.indexOf(e);
          return { elementoId: e.id, profesorResponsableId: profesores[indice % 50].id,
            estado: 'CONFIRMADO', fuente: 'PILOTO', fuenteId: 'piloto', actorId: 'piloto', vigenteDesde: desde };
        });
        await db.asignacionResponsable.createMany({ data: responsables });
        await db.elemento.updateMany({ where: { id: { in: responsables.map((a) => a.elementoId) } }, data: { estadoResponsabilidad: 'CONFIRMADO' } });
        await db.filaInventarioProfesor.createMany({ data: data.map((e, n) => ({
          inventarioProfesorId: inventarios[(inicio + n) % 50].id,
          numeroFila: Math.floor((inicio + n) / 50) + 1,
          placa: e.placa, placaNormalizada: e.placaNormalizada, descripcionLiteral: `Descripción oficial ${inicio + n}`,
        })) });
        elementoHistoria ??= data.find((e) => e.vigenteHasta === null).id;
      }
      await db.mantenimiento.createMany({ data: Array.from({ length: 500 }, (_, i) => ({
        elementoId: elementoHistoria, tipo: 'PREVENTIVO', descripcion: `Revisión ${i}`,
        responsable: 'Piloto', realizadoEn: desde,
      })) });
      await db.observacion.createMany({ data: Array.from({ length: 500 }, (_, i) => ({
        elementoId: elementoHistoria, texto: `Observación piloto ${i}`, actorId: 'piloto',
      })) });
      const grupo = await db.grupoElementosSimilares.create({ data: { nombre: 'Grupo piloto' } });
      const foto = await db.archivoAlmacenado.create({ data: { tipo: 'FOTOGRAFIA', nombreOriginal: 'piloto.png',
        mime: 'image/png', extension: '.png', tamanoBytes: 1, sha256: 'a'.repeat(64), rutaLogica: 'piloto/foto.png', autorId: 'piloto' } });
      await db.fotografia.create({ data: { grupoElementosSimilaresId: grupo.id, archivoAlmacenadoId: foto.id,
        referenciaAlmacenamiento: foto.id, nombre: foto.nombreOriginal, mime: foto.mime, actorId: 'piloto' } });
      await db.elemento.updateMany({ where: { ubicacionActualId: locations[0].id }, data: { grupoElementosSimilaresId: grupo.id } });
      const [elementos, ubicaciones, sinPlaca, bajas] = await Promise.all([
        db.elemento.count(), db.ubicacion.count(), db.elemento.count({ where: { placa: null } }),
        db.elemento.count({ where: { estadoAdministrativo: 'DADO_DE_BAJA' } }),
      ]);
      if (elementos !== totalElementos || ubicaciones !== totalUbicaciones || !sinPlaca || !bajas) throw new Error('La carga no cumple el volumen previsto.');
      const service = new ElementosService(db, new AuditService(db));
      const filtro = { buscar: 'Piloto Equipo', estado: 'FUNCIONANDO', ubicacionId: locations[0].id, pagina: 1, tamano: 25 };
      const warmup = await service.listar(filtro);
      if (warmup.total === 0) throw new Error('La consulta de medición no encontró datos.');
      const times = [];
      for (let i = 0; i < muestras; i++) {
        const start = performance.now();
        const result = await service.listar(filtro);
        times.push(performance.now() - start);
        if (result.total !== warmup.total || result.items.length !== Math.min(result.total, 25)) throw new Error('Resultado de consulta inconsistente.');
      }
      times.sort((a, b) => a - b);
      console.log(`Carga: ${elementos} elementos, ${ubicaciones} ubicaciones, ${sinPlaca} sin placa, ${bajas} dados de baja.`);
      console.log(`Consulta combinada: ${warmup.total} coincidencias, página de hasta 25; ${muestras} mediciones tras calentamiento.`);
      const resumen = (t) => {
        const medio = Math.floor(t.length / 2);
        const mediana = t.length % 2 ? t[medio] : (t[medio - 1] + t[medio]) / 2;
        return `mínimo ${t[0].toFixed(2)} ms; mediana ${mediana.toFixed(2)} ms; ${t.length >= 30 ? `p95 ${t[Math.ceil(t.length * 0.95) - 1].toFixed(2)} ms; ` : ''}máximo ${t.at(-1).toFixed(2)} ms`;
      };
      console.log(`combinada: ${resumen(times)}`);
      const audit = new AuditService(db);
      const inventariosService = new InventariosProfesoresService(db, audit);
      const conciliacion = new ConciliacionService(db, audit, new AlertasService(db));
      const lai = new LaiService(db);
      const hojas = new HojasVidaService(db);
      const ubicacionesService = new UbicacionesService(db);
      const comienzoPerfil = performance.now();
      perfilActivo = true;
      const resultadoPerfil = await conciliacion.conciliarInventario(inventarios[0].id, 'piloto');
      perfilActivo = false;
      console.log(`Perfil conciliación: ${resultadoPerfil.procesados} elementos; ${perfil.consultas} consultas SQL, ${perfil.transacciones} BEGIN, ${perfil.bloqueos} bloqueos, ${perfil.candidatos} consultas de candidatos, ${perfil.reversiones} ROLLBACK; SQL acumulado ${perfil.sqlMs} ms, total ${(performance.now() - comienzoPerfil).toFixed(2)} ms.`);
      console.log(`Perfil por tipo SQL: ${JSON.stringify(perfil.porTipo)}`);
      const medidas = [
        ['texto', () => service.listar({ buscar: 'Piloto Equipo', pagina: 1, tamano: 25 })],
        ['placa', () => service.listar({ placa: 'PILOTO000001', pagina: 1, tamano: 25 })],
        ['aula', () => service.listar({ aulaId: locations[0].id, pagina: 1, tamano: 25 })],
        ['profesor', () => service.listar({ profesorId: profesores[0].id, pagina: 1, tamano: 25 })],
        ['historial 1000 eventos', () => service.historial(elementoHistoria)],
        [`ubicaciones paginadas (${totalUbicaciones})`, () => ubicacionesService.listar(1, 25)],
        ['buscar placa oficial', () => inventariosService.buscarPlaca('PILOTO000001')],
        ['LAI aula', () => lai.previsualizar(locations[0].id, new Date())],
        ['hojas de vida aula', () => hojas.previsualizarLote(locations[0].id)],
        ['conciliación inventario', () => conciliacion.conciliarInventario(inventarios[0].id, 'piloto')],
      ];
      for (const [nombre, ejecutar] of medidas) {
        await ejecutar();
        const duraciones = [];
        for (let i = 0; i < muestras; i++) { const start = performance.now(); await ejecutar(); duraciones.push(performance.now() - start); }
        duraciones.sort((a, b) => a - b);
        console.log(`${nombre}: ${resumen(duraciones)}`);
      }
      console.log(`Inventario conciliado: ${await db.filaInventarioProfesor.count({ where: { inventarioProfesorId: inventarios[0].id } })} filas.`);
      for (const [nombre, filtroReal] of [
        ['profesor', { profesorId: profesores[0].id, pagina: 1, tamano: 25 }],
        ['texto', { buscar: 'Piloto Equipo', pagina: 1, tamano: 25 }],
      ]) {
        capturas.length = 0;
        capturarListado = true;
        await service.listar(filtroReal);
        capturarListado = false;
        for (const [indice, consulta] of capturas.entries()) {
          console.log(`SQL real ${nombre} ${indice + 1}: ${consulta.sql} parámetros=${JSON.stringify(consulta.parametros)}`);
          const sqlExplicable = nombre === 'profesor' ? consulta.sql.replace('"profesorResponsableId" = $1', '"profesorResponsableId" = $1::uuid') : consulta.sql;
          const planFilas = await db.$queryRawUnsafe(`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${sqlExplicable}`, ...consulta.parametros);
          const plan = planFilas[0]['QUERY PLAN'][0];
          const nodos = [];
          const recorrer = (nodo) => { nodos.push(`${nodo['Node Type']}${nodo['Index Name'] ? ` (${nodo['Index Name']})` : ''}: filas=${nodo['Actual Rows']}`); for (const hijo of nodo.Plans || []) recorrer(hijo); };
          recorrer(plan.Plan);
          console.log(`EXPLAIN real ${nombre} ${indice + 1}: ${nodos.join(', ')}; ejecución ${plan['Execution Time']} ms; buffers=${plan.Plan['Shared Hit Blocks'] || 0}/${plan.Plan['Shared Read Blocks'] || 0}`);
        }
      }
      await db.ubicacion.createMany({ data: Array.from({ length: 1000 - totalUbicaciones }, (_, i) => ({ nombre: `Extra ${i}`, tipo: 'AULA' })) });
      await ubicacionesService.listar(1, 25);
      const tiemposUbicacion = [];
      for (let i = 0; i < muestras; i++) { const start = performance.now(); await ubicacionesService.listar(1, 25); tiemposUbicacion.push(performance.now() - start); }
      tiemposUbicacion.sort((a, b) => a - b);
      console.log(`ubicaciones paginadas (1000): ${resumen(tiemposUbicacion)}`);
      const planes = [
        ['placa', await db.$queryRaw`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) SELECT "id" FROM "Elemento" WHERE "placaNormalizada" = 'PILOTO000001'`],
        ['aula', await db.$queryRaw`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) SELECT "id" FROM "Elemento" WHERE "ubicacionActualId" = ${locations[0].id}::uuid`],
        ['índice de asignación', await db.$queryRaw`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) SELECT "elementoId" FROM "AsignacionResponsable" WHERE "profesorResponsableId" = ${profesores[0].id}::uuid AND "vigenteHasta" IS NULL`],
        ['candidatos conciliación', await db.$queryRaw`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) SELECT f."id" FROM "FilaInventarioProfesor" f JOIN "InventarioProfesor" i ON i."id" = f."inventarioProfesorId" WHERE f."placaNormalizada" = 'PILOTO000001' AND i."vigenteHasta" IS NULL`],
        ['combinada', await db.$queryRaw`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) SELECT "id" FROM "Elemento" WHERE ("nombre" ILIKE '%Piloto Equipo%' OR "placa" ILIKE '%Piloto Equipo%') AND "estadoOperativo" = 'FUNCIONANDO' AND "ubicacionActualId" = ${locations[0].id}::uuid`],
      ];
      for (const [nombre, filas] of planes) {
        const plan = filas[0]['QUERY PLAN'][0];
        const nodos = [];
        const recorrer = (nodo) => { nodos.push(`${nodo['Node Type']}${nodo['Index Name'] ? ` (${nodo['Index Name']})` : ''}`); for (const hijo of nodo.Plans || []) recorrer(hijo); };
        recorrer(plan.Plan);
        console.log(`EXPLAIN ${nombre}: ${nodos.join(', ')}; ejecución ${plan['Execution Time']} ms`);
      }
    } finally { await db.$disconnect(); }
  } finally {
    if (created) await admin.$executeRawUnsafe(`DROP SCHEMA "${schema}" CASCADE`);
    await admin.$disconnect();
  }
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
