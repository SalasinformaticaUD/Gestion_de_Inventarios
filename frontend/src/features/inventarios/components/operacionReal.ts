import { InventariosApiError } from '../api/inventariosApi';

export function mensajeOperacion(error: unknown): string {
  if (error instanceof InventariosApiError) {
    if (/COSMOS_NO_CONFIGURADO|Service Unavailable|\b503\b/i.test(`${error.message} ${error.code}`)) return 'El servicio no está disponible en este momento. Intente nuevamente más tarde.';
    return `${error.message} (${error.status || 'sin conexión'} · ${error.code})${error.correlationId ? ` Referencia: ${error.correlationId}` : ''}`;
  }
  return error instanceof Error ? error.message : 'No se pudo completar la operación.';
}
