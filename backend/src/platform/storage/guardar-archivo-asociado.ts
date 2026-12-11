import type { ArchivoAlmacenado } from '@prisma/client';
import type { StorageService } from './storage.service';
import type { GuardarArchivo } from './storage.contract';

/** Solo compensa el archivo nuevo de esta llamada; no constituye atomicidad disco/BD. */
export async function guardarArchivoAsociado<T>(storage: Pick<StorageService, 'guardar' | 'descartarNoAsociado' | 'conRecuperacion'>,
  entrada: GuardarArchivo, asociar: (archivo: ArchivoAlmacenado) => Promise<T>): Promise<T> {
  return storage.conRecuperacion(entrada, async (id, confirmarReserva) => {
  const archivo = await storage.guardar(entrada, id);
  try {
    await confirmarReserva();
    return await asociar(archivo);
  } catch (error) {
    await storage.descartarNoAsociado(archivo.id, entrada.autorId);
    throw error;
  }
  });
}
