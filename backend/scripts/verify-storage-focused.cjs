const assert = require('node:assert/strict');
const { StorageService } = require('../dist/platform/storage/storage.service');
const { LectorXlsxService } = require('../dist/platform/importaciones/lector-xlsx.service');

async function main() {
  let escrituras = 0;
  const storage = new StorageService({ archivoAlmacenado: { create: async () => { escrituras++; throw new Error('No debe persistir'); } } },
    { get: key => key === 'MAX_FILE_SIZE_MB' ? 1 : undefined }, { puedeLeer: async () => false });
  const entrada = { tipo: 'EVIDENCIA', autorId: 'control', nombreOriginal: 'control.pdf', contenido: Buffer.from('contenido de texto') };
  const rechazar = async (cambio, codigo) => assert.rejects(() => storage.guardar({ ...entrada, ...cambio }), e => e.getResponse?.().code === codigo);
  for (const nombreOriginal of ['../a.pdf', 'a\\b.pdf', 'a:stream.pdf', 'CON.pdf', 'lpt1.pdf', 'a\u202Efdp.pdf', 'a\n.pdf', 'a?.pdf', 'a.pdf.', `${'a'.repeat(256)}.pdf`]) {
    await rechazar({ nombreOriginal }, 'NOMBRE_ARCHIVO_INVALIDO');
  }
  await rechazar({ contenido: Buffer.alloc(0) }, 'TAMANO_ARCHIVO_INVALIDO');
  await rechazar({ contenido: Buffer.alloc(1024 * 1024 + 1) }, 'TAMANO_ARCHIVO_INVALIDO');
  // El tamaño exacto pasa el límite y llega a validación de contenido.
  await rechazar({ contenido: Buffer.alloc(1024 * 1024) }, 'FORMATO_ARCHIVO_INVALIDO');
  await rechazar({}, 'FORMATO_ARCHIVO_INVALIDO');
  await rechazar({ nombreOriginal: 'truncado.png', contenido: Buffer.from('89504e470d0a1a0a', 'hex') }, 'FORMATO_ARCHIVO_INVALIDO');
  const lector = new LectorXlsxService();
  await assert.rejects(() => lector.extraerEnProceso(Buffer.from('archivo corrupto')), e => e.getResponse?.().codigo === 'XLSX_ZIP_INVALIDO');
  assert.equal(escrituras, 0);
  console.log('Correcto: 10 nombres maliciosos, vacio, exceso de tamaño, MIME falso y XLSX corrupto; cero escrituras. Persistencia no ejecutada.');
}
main().catch(e => { console.error(e); process.exitCode = 1; });
