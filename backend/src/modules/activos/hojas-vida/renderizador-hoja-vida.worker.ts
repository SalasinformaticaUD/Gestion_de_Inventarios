import { parentPort, workerData } from 'node:worker_threads';
import { renderizarHojaVida } from './renderizador-hoja-vida';
void renderizarHojaVida(workerData).then(
  (resultado) => parentPort!.postMessage({ resultado }),
  () =>
    parentPort!.postMessage({ errorCodigo: 'RENDERIZADO_HOJA_VIDA_FALLIDO' }),
);
