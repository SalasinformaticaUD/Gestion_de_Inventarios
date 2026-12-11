import { request, InventariosApiError } from './inventariosApi';
import { cosmosRequestHeaders } from '@/features/auth/lib/cosmosSession';
import { inventoryApiUrl } from '@/config/inventarios';

export type FotografiaReal = { id: string; grupoElementosSimilaresId: string; nombre: string; mime: string; creadaEn: string };
export type GrupoCatalogo = { id: string; nombre: string; creadoEn: string; elementosTotal: number };
export type PaginaCatalogo<T> = { items: T[]; total: number; pagina: number; tamano: number };
export function parametrosCatalogo(pagina = 1, tamano = 25, buscar?: string) {
  if (!Number.isSafeInteger(pagina) || pagina < 1 || !Number.isSafeInteger(tamano) || tamano < 1 || tamano > 100) throw new Error('Página o tamaño inválidos (máximo 100).');
  if (buscar !== undefined && (typeof buscar !== 'string' || buscar.trim().length > 200)) throw new Error('La búsqueda admite hasta 200 caracteres.');
  return new URLSearchParams({ pagina: String(pagina), tamano: String(tamano), ...(buscar?.trim() ? { buscar: buscar.trim() } : {}) });
}
export type EventoTecnico = { id: string; tipo: string; secuencia: number; registradoEn: string; fechaRegistro: string; nombre?: string; texto?: string; descripcion?: string; actorId?: string; verificacionId?: string | null };
export function validarArchivoTecnico(archivo: File, fotografia = false) {
  if (!archivo.size || archivo.size > 10 * 1024 * 1024) throw new Error('Seleccione un archivo de hasta 10 MB con contenido.');
  if (fotografia && !archivo.type.startsWith('image/')) throw new Error('Seleccione una imagen. El servidor verificará su contenido.');
}
async function cargar<T>(ruta: string, archivo: File, fotografia = false) {
  validarArchivoTecnico(archivo, fotografia);
  const body = new FormData(); body.set('archivo', archivo);
  return request<T>(ruta, { method: 'POST', body });
}
export async function descargarArchivoTecnico(ruta: string) {
  const correlationId = crypto.randomUUID();
  let respuesta: Response;
  try { respuesta = await fetch(`${inventoryApiUrl}${ruta}`, { headers: { ...cosmosRequestHeaders(), 'x-correlation-id': correlationId } }); }
  catch { throw new InventariosApiError(0, 'RED_NO_DISPONIBLE', 'No se pudo descargar el archivo.', correlationId); }
  if (!respuesta.ok) {
    const e = await respuesta.json().catch(() => ({}));
    throw new InventariosApiError(respuesta.status, e.code ?? e.codigo ?? 'DESCARGA_FALLIDA', e.message ?? 'Archivo no disponible para esta sesión.', e.correlationId ?? correlationId);
  }
  const header = respuesta.headers.get('content-disposition') ?? '';
  let nombre = header.match(/filename="?([^";]+)"?/i)?.[1] ?? 'archivo';
  const utf8 = header.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  if (utf8) { try { nombre = decodeURIComponent(utf8); } catch { /* Usa nombre alternativo. */ } }
  return { nombre, contenido: await respuesta.blob() };
}
export const archivosTecnicosApi = {
  grupos: (buscar = '', pagina = 1, signal?: AbortSignal) => request<PaginaCatalogo<GrupoCatalogo>>(`/grupos-similares?${parametrosCatalogo(pagina, 25, buscar)}`, { signal }),
  fotografias: (grupoId: string, pagina = 1, signal?: AbortSignal) => request<PaginaCatalogo<Pick<FotografiaReal, 'id' | 'nombre' | 'mime' | 'creadaEn'>>>(`/grupos-similares/${encodeURIComponent(grupoId)}/fotografias?${parametrosCatalogo(pagina)}`, { signal }),
  crearGrupo: (nombre: string, elementoIds: string[]) => request<{ id: string; nombre: string; elementos: { id: string }[] }>('/grupos-similares', { method: 'POST', body: JSON.stringify({ nombre, elementoIds }) }),
  cargarFotografia: (grupoId: string, archivo: File) => cargar<FotografiaReal>(`/grupos-similares/${encodeURIComponent(grupoId)}/fotografias/archivos`, archivo, true),
  fotografia: (grupoId: string, fotoId: string, signal?: AbortSignal) => request<{ fotografiaId: string; nombreOriginal: string; mime: string; tamanoBytes: number }>(`/grupos-similares/${encodeURIComponent(grupoId)}/fotografias/${encodeURIComponent(fotoId)}`, { signal }),
  descargarFotografia: (grupoId: string, fotoId: string) => descargarArchivoTecnico(`/grupos-similares/${encodeURIComponent(grupoId)}/fotografias/${encodeURIComponent(fotoId)}/descarga`),
  historial: (elementoId: string) => request<EventoTecnico[]>(`/elementos/${encodeURIComponent(elementoId)}/historial`),
  cargarEvidencia: (elementoId: string, archivo: File) => cargar<{ id: string }>(`/elementos/${encodeURIComponent(elementoId)}/evidencias/archivos`, archivo),
  descargarEvidencia: (elementoId: string, evidenciaId: string) => descargarArchivoTecnico(`/elementos/${encodeURIComponent(elementoId)}/evidencias/archivos/${encodeURIComponent(evidenciaId)}/descarga`),
};
