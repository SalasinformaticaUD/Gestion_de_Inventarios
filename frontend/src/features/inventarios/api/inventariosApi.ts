import { inventoryApiUrl, useInventoryMocks } from "@/config/inventarios";
import type { InventariosGateway } from "./contrato";
import { mockInventariosApi } from "./mockInventariosApi";
import { extraerRespuesta, normalizarPaginacion, serializarFiltros, type ApiFieldErrors } from "./protocolo";
import { cosmosRequestHeaders } from "@/features/auth/lib/cosmosSession";

export class InventariosApiError extends Error {
  constructor(public status: number, public code: string, message: string, public correlationId?: string, public fieldErrors?: ApiFieldErrors) { super(message); }
}

const apiReal: InventariosGateway = {
  async estadoIntegracion() { await request("/health"); return { origen: "api", disponible: true, mensaje: "La API respondió correctamente a la comprobación de salud." }; },
  async resumen() { return request("/inventarios/resumen"); },
  async listar(filtros) { const query = serializarFiltros(filtros); const body = await request(`/elementos${query ? `?${query}` : ""}`); return normalizarPaginacion(body, filtros); },
  async obtener(id) { return request(`/elementos/${id}`); },
  async crear(body) { return request("/elementos", { method: "POST", body: JSON.stringify(body) }); },
  async actualizar(id, body) { return request(`/elementos/${id}`, { method: "PATCH", body: JSON.stringify(body) }); },
  async consultarBodega() { return request("/bodega"); },
  async solicitarOperacionBodega(body) { return request("/bodega/operaciones", { method: "POST", body: JSON.stringify(body) }); },
  async cargarArchivo(input) { const form = new FormData(); form.set("archivo", input.archivo); form.set("tipo", input.tipo); if (input.referencia) form.set("referencia", input.referencia); return request("/archivos", { method: "POST", body: form }); },
  async adjuntarEvidencia(elementoId, archivo) {
    const form = new FormData();
    form.set("archivo", archivo);
    form.set("tipo", "EVIDENCIA");
    const guardado = await request<{ id: string; nombreOriginal: string; mime: string }>("/archivos", { method: "POST", body: form });
    await request(`/elementos/${encodeURIComponent(elementoId)}/evidencias`, { method: "POST", body: JSON.stringify({
      referenciaAlmacenamiento: guardado.id, nombre: guardado.nombreOriginal, mime: guardado.mime,
    }) });
  },
  async consultarTrabajo(id) { return request(`/trabajos/${id}`); },
  async descargarResultado(id) { const response = await fetch(`${inventoryApiUrl}/trabajos/${id}/descarga`, { headers: cosmosRequestHeaders() }); if (!response.ok) throw new InventariosApiError(response.status, "DESCARGA_FALLIDA", "No fue posible descargar el resultado."); return { nombre: response.headers.get("content-disposition")?.match(/filename="?([^";]+)"?/)?.[1] ?? `resultado-${id}`, mimeType: response.headers.get("content-type") ?? "application/octet-stream", contenido: await response.blob() }; },
  async listarAlertas() { return request("/alertas"); },
  async ejecutarAccionAlerta(id, accion) { return request(`/alertas/${id}/acciones`, { method: "POST", body: JSON.stringify({ accion }) }); },
  async listarNotificaciones() { return request("/notificaciones"); },
  async marcarNotificacionLeida(id) { return request(`/notificaciones/${id}/leida`, { method: "PATCH" }); },
};
export async function request<T = unknown>(path: string, init?: RequestInit): Promise<T> { const correlationId = crypto.randomUUID(); const headers = new Headers({ ...cosmosRequestHeaders(), ...init?.headers }); headers.set("x-correlation-id", correlationId); if (!(init?.body instanceof FormData)) headers.set("Content-Type", "application/json"); let response: Response; try { response = await fetch(`${inventoryApiUrl}${path}`, { ...init, headers }); } catch { throw new InventariosApiError(0, "RED_NO_DISPONIBLE", "No fue posible conectar con el servicio de inventarios.", correlationId); } const body = await response.json().catch(() => ({})); if (!response.ok) { const error = body as { code?: string; message?: string; correlationId?: string; errors?: ApiFieldErrors }; throw new InventariosApiError(response.status, error.code ?? "ERROR_HTTP", error.message ?? `No fue posible completar la solicitud (${response.status}).`, error.correlationId ?? correlationId, error.errors); } return extraerRespuesta(body) as T; }
export const inventariosApi = useInventoryMocks ? mockInventariosApi : apiReal;
