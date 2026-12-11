import { BadRequestException } from '@nestjs/common';
import { Worker } from 'node:worker_threads';

/** Aisla CPU de lectura/renderizado; no mueve accesos Prisma al hilo. */
export function ejecutarWorker<T>(ruta: string, datos: unknown, signal?: AbortSignal): Promise<T> {
  if (signal?.aborted) return Promise.reject(new Error('TRABAJO_CANCELADO'));
  return new Promise((resolve, reject) => {
    const worker = new Worker(ruta, { workerData: datos, resourceLimits: { maxOldGenerationSizeMb: 256, maxYoungGenerationSizeMb: 32 } });
    let finalizado = false;
    const limpiar = () => { clearTimeout(timer); signal?.removeEventListener('abort', cancelar); };
    const fallar = (error: Error) => { if (finalizado) return; finalizado = true; limpiar(); void worker.terminate(); reject(error); };
    const cancelar = () => fallar(new Error('TRABAJO_CANCELADO'));
    const timer = setTimeout(() => fallar(new Error('WORKER_TIEMPO_AGOTADO')), 120_000);
    signal?.addEventListener('abort', cancelar, { once: true });
    worker.once('message', (mensaje: { resultado?: T; errorCodigo?: string }) => {
      if (mensaje.errorCodigo) { fallar(new BadRequestException({ codigo: mensaje.errorCodigo })); return; }
      if (finalizado) return;
      finalizado = true; limpiar(); resolve(mensaje.resultado as T);
    });
    worker.once('error', fallar);
    worker.once('exit', () => { if (!finalizado) fallar(new Error('WORKER_INTERRUMPIDO')); });
  });
}
