const assert = require('node:assert/strict');
const { JobsService } = require('../dist/platform/jobs/jobs.service');
const { AlertasService } = require('../dist/platform/alertas/alertas.service');
async function main() {
  const alertas = new Map();
  let estado = 'PROCESANDO';
  const tx = {
    trabajo: { updateMany: async ({ where, data }) => {
      if (estado !== where.estado || where.leaseToken !== 'vigente') return { count: 0 };
      estado = data.estado; return { count: 1 };
    } },
    alertaCondicion: { upsert: async ({ where, create }) => { alertas.set(where.clave, create); return create; } },
  };
  const prisma = { $transaction: async fn => fn(tx) };
  const jobs = new JobsService(prisma, new AlertasService(prisma));
  const trabajo = { id: 'control', leaseToken: 'vigente', intentos: 1, maxIntentos: 2 };
  await jobs.fallar(trabajo, 'ERROR_CONTROLADO');
  assert.equal(estado, 'PENDIENTE'); assert.equal(alertas.size, 0);
  estado = 'PROCESANDO';
  await jobs.fallar({ ...trabajo, intentos: 2 }, 'ERROR_CONTROLADO');
  assert.equal(estado, 'FALLIDO'); assert.equal(alertas.size, 1);
  assert.equal(alertas.get('trabajo-fallido:control').detalle.codigo, 'ERROR_CONTROLADO');
  await jobs.fallar({ ...trabajo, intentos: 2 }, 'ERROR_CONTROLADO');
  assert.equal(alertas.size, 1);
  estado = 'PROCESANDO';
  await jobs.fallar({ ...trabajo, leaseToken: 'vencido', intentos: 2 });
  assert.equal(estado, 'PROCESANDO');
  console.log('JobsService/AlertasService reales: reintento, fallo terminal, alerta y lease ajeno comprobados con persistencia simulada; sin PostgreSQL.');
}
main().catch(e => { console.error(e); process.exitCode = 1; });
