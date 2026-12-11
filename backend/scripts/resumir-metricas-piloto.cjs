// Lee logs por stdin; nunca imprime líneas originales, rutas ni identificadores.
const readline = require('node:readline');
function resumir(eventos) {
  const grupos = new Map();
  for (const e of eventos) {
    const http = e.event === 'http_request', job = e.event === 'job_finished';
    const duracion = http ? e.durationMs : e.duracionMs;
    if ((!http && !job) || !Number.isFinite(duracion) || duracion < 0) continue;
    // Consultas GET; trabajos separados para no mezclar solicitudes con intentos.
    if (http && e.method !== 'GET') continue;
    const clave = http ? `HTTP_GET_${e.statusCode >= 400 ? 'ERROR' : 'OK'}` : `JOB_${e.categoria === 'EXPORTACION' ? 'EXPORTACION' : e.categoria === 'IMPORTACION' ? 'IMPORTACION' : 'OTRO'}`;
    if (!grupos.has(clave)) grupos.set(clave, []);
    grupos.get(clave).push(duracion);
  }
  return [...grupos].map(([grupo, valores]) => {
    valores.sort((a,b) => a-b);
    return { grupo, muestras: valores.length, p95Ms: valores[Math.ceil(valores.length * .95)-1], maxMs: valores.at(-1), evidenciaEscasa: valores.length < 20 };
  });
}
module.exports = { resumir };
if (require.main === module) {
  if (process.argv.includes('--self-check')) {
    const assert = require('node:assert/strict');
    const eventos = Array.from({ length: 20 }, (_,i) => ({ event: 'http_request', method: 'GET', statusCode: 200, durationMs: i+1 }));
    assert.equal(resumir(eventos)[0].p95Ms, 19);
    assert.deepEqual(resumir([{ event: 'job_finished', duracionMs: -1 }]), []);
    assert.equal(resumir([{ event: 'job_finished', categoria: 'IMPORTACION', duracionMs: 7 }])[0].p95Ms, 7);
    console.log('p95 nearest-rank comprobado con 20 muestras sintéticas; no es rendimiento del piloto.');
  } else {
    const eventos = [];
    const lector = readline.createInterface({ input: process.stdin });
    lector.on('line', line => { try { eventos.push(JSON.parse(line.slice(line.indexOf('{')))); } catch {} });
    lector.on('close', () => console.log(JSON.stringify({ grupos: resumir(eventos), limite: 'HTTP GET agregado; Jobs mide intentos, no cola ni resultado completo. Separar archivos por escenario y tamaño de lote.' })));
  }
}
