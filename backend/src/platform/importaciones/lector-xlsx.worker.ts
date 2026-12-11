import { parentPort, workerData } from 'node:worker_threads';
import { LectorXlsxService } from './lector-xlsx.service';
const { contenido } = workerData as { contenido: Uint8Array };
void new LectorXlsxService().extraerEnProceso(Buffer.from(contenido)).then(resultado => parentPort!.postMessage({ resultado }), (error: unknown) => {
  const respuesta = error && typeof error === 'object' && 'getResponse' in error && typeof error.getResponse === 'function' ? error.getResponse() as { codigo?: string } : undefined;
  parentPort!.postMessage({ errorCodigo: respuesta?.codigo ?? 'XLSX_INVALIDO' });
});
