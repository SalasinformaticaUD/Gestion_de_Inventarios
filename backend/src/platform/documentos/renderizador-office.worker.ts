import { parentPort, workerData } from 'node:worker_threads';
import { RenderizadorOfficeService } from './renderizador-office.service';
const entrada = workerData as { plantilla: Uint8Array; formato: 'XLSX' | 'DOCX'; datos: Record<string, unknown>; imagenes: Record<string, Uint8Array>; camposRequeridos: string[] };
const imagenes = Object.fromEntries(Object.entries(entrada.imagenes).map(([campo, bytes]) => [campo, Buffer.from(bytes)]));
void new RenderizadorOfficeService().renderizar(Buffer.from(entrada.plantilla), entrada.formato, entrada.datos, imagenes, entrada.camposRequeridos)
  .then(contenido => parentPort?.postMessage({ contenido }))
  .catch((error: unknown) => {
    const respuesta = error && typeof error === 'object' && 'getResponse' in error && typeof error.getResponse === 'function'
      ? error.getResponse() as { codigo?: string } : undefined;
    parentPort?.postMessage({ error: respuesta?.codigo ?? 'PLANTILLA_DOCUMENTAL_INVALIDA' });
  });
