import { request, InventariosApiError } from './inventariosApi';
import { inventoryApiUrl } from '@/config/inventarios';
import { cosmosRequestHeaders } from '@/features/auth/lib/cosmosSession';

export type GeneracionLai = { id: string; estado: string; progreso: number; errorCodigo?: string | null; resultadoArchivoId?: string | null; metadatos: { fechaCorte: string; plantilla: { version?: string; aprobacionInstitucional?: boolean }; elementosIncluidos: string[]; advertencias: { codigo: string }[] } };
export type SolicitudLai = { aulaId: string; fechaCorte: string; claveIdempotencia: string; administrativos: Record<string, string>; secciones: { elementoId: string; seccion: 'EQUIPOS' | 'MOBILIARIO' | 'EPC' }[] };
export type CampoPrevisualizacionLai = { valor: string; fuente: 'ELEMENTO' | 'INVENTARIO_OFICIAL' | 'RESPONSABILIDAD_CONFIRMADA' | 'NO_DISPONIBLE' };
export type PrevisualizacionLai = {
  aulaId: string; fechaCorte: string;
  filas: { numero: number; placa: CampoPrevisualizacionLai; descripcion: CampoPrevisualizacionLai; profesorResponsable: CampoPrevisualizacionLai; estadoResponsabilidad: string }[];
  advertencias: { codigo: string; filas: number[]; placaNormalizada: string | null }[];
};
/** Comparte el ID y el instante entre la consulta documental y la solicitud de generación. */
export function criteriosLai(aulaId: string, fechaCorte: string) {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(aulaId)) throw new Error('Seleccione un aula válida.');
  if (!fechaCorte.trim() || !Number.isFinite(new Date(fechaCorte).getTime())) throw new Error('Indique una fecha de corte válida antes de continuar.');
  return { aulaId, fechaCorte: new Date(fechaCorte).toISOString() };
}
export const trabajoLaiActivo = (estado: string) => ['PENDIENTE', 'PROCESANDO'].includes(estado);
export const laiApi = {
  previsualizar(aulaId: string, fechaCorte: string, signal?: AbortSignal) {
    const query = new URLSearchParams(criteriosLai(aulaId, fechaCorte));
    return request<PrevisualizacionLai>(`/lai/previsualizacion?${query}`, { signal });
  },
  async aulas() {
    const aulas: { id: string; nombre: string; tipo: string }[] = [];
    let pagina = 1;
    let total = 0;
    do {
      const resultado = await request<{ items: typeof aulas; total: number; tamano: number }>(`/ubicaciones?pagina=${pagina}&tamano=100`);
      aulas.push(...resultado.items); total = resultado.total;
      if (!resultado.items.length) break;
      pagina++;
    } while (aulas.length < total);
    return aulas.filter((aula) => aula.tipo === 'AULA');
  },
  solicitar: (datos: SolicitudLai) => request<GeneracionLai>('/lai/generaciones', { method: 'POST', body: JSON.stringify(datos) }),
  consultar: (id: string) => request<GeneracionLai>(`/lai/generaciones/${encodeURIComponent(id)}`),
  async descargar(id: string) {
    const correlationId = crypto.randomUUID();
    let respuesta: Response;
    try { respuesta = await fetch(`${inventoryApiUrl}/lai/generaciones/${encodeURIComponent(id)}/descarga`, { headers: { ...cosmosRequestHeaders(), 'x-correlation-id': correlationId } }); }
    catch { throw new InventariosApiError(0, 'RED_NO_DISPONIBLE', 'No se pudo conectar para descargar el LAI.', correlationId); }
    if (!respuesta.ok) {
      const error = await respuesta.json().catch(() => ({}));
      throw new InventariosApiError(respuesta.status, error.code ?? error.codigo ?? 'DESCARGA_FALLIDA', error.message ?? 'El LAI no está disponible.', error.correlationId ?? correlationId);
    }
    const encabezado = respuesta.headers.get('content-disposition') ?? '';
    const utf8 = encabezado.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
    let nombre = encabezado.match(/filename="?([^";]+)"?/i)?.[1] ?? `lai-${id}.xlsx`;
    if (utf8) { try { nombre = decodeURIComponent(utf8); } catch { /* Conserva el nombre alternativo. */ } }
    return { nombre, contenido: await respuesta.blob() };
  },
};
