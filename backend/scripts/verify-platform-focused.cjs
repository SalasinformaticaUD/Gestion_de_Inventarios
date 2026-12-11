// Comprobación acotada: lector/hilo y worker reales; persistencia Jobs simulada.
const assert = require('node:assert/strict');
const { Workbook } = require('exceljs');
const { LectorXlsxService } = require('../dist/platform/importaciones/lector-xlsx.service');
const { JobsWorker } = require('../dist/platform/jobs/jobs.worker');
const { HealthController } = require('../dist/platform/health.controller');

async function main() {
  const libro = new Workbook();
  const hoja = libro.addWorksheet('Datos');
  for (let i = 1; i <= 10000; i++) hoja.addRow([`PLACA-${i}`, `Equipo ${i}`, i]);
  const contenido = Buffer.from(await libro.xlsx.writeBuffer());
  const inicio = performance.now();
  const filas = await new LectorXlsxService().extraer(contenido);
  const duracionMs = Math.round(performance.now() - inicio);
  assert.equal(filas.length, 10000);
  assert.equal(filas[9999].valores.A, 'PLACA-10000');
  assert.ok(duracionMs < 300000);

  let pendiente = true, completado = false, fallido = false, progreso = 0;
  const trabajo = { id: 'control', tipo: 'CONTROL', leaseToken: 'lease', correlationId: 'control' };
  const jobs = {
    reclamar: async () => { if (!pendiente) return null; pendiente = false; return trabajo; },
    renovar: async () => true,
    progreso: async (_id, _token, valor) => { progreso = valor; },
    completar: async () => { completado = true; },
    fallar: async () => { fallido = true; pendiente = true; },
  };
  let intento = 0;
  const worker = new JobsWorker(jobs);
  worker.registrar('CONTROL', async (_t, ctx) => { await ctx.progreso(50); if (++intento === 1) throw new Error('fallo controlado'); });
  assert.equal(await worker.ejecutarUnaVez(), true);
  await worker.onModuleDestroy();
  assert.equal(fallido, true);
  assert.equal(progreso, 50);
  // Nueva instancia simula reinicio del ejecutor; el doble conserva la cola pendiente.
  const recuperado = new JobsWorker(jobs);
  recuperado.registrar('CONTROL', async (_t, ctx) => { await ctx.progreso(100); });
  await recuperado.ejecutarUnaVez();
  await recuperado.onModuleDestroy();
  assert.equal(completado, true);
  assert.equal(progreso, 100);
  let disponible = false;
  const health = new HealthController({ $queryRaw: async () => { if (!disponible) throw new Error('secreto-no-publicable'); return []; } });
  await assert.rejects(() => health.check());
  disponible = true;
  assert.equal((await health.check()).status, 'ok');
  console.log(JSON.stringify({ lector: { filas: filas.length, duracionMs, objetivoMs: 300000 }, jobs: 'fallo/progreso/reinicio con persistencia simulada', dependencia: 'caida/recuperacion simulada', postgres: 'NO ejecutado' }));
}
main().catch(e => { console.error(e); process.exitCode = 1; });
