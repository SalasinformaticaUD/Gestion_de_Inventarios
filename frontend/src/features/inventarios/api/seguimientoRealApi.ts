import { request } from './inventariosApi';

export type AlertaReal = { id: string; tipo: string; severidad: string; recursoTipo: string; recursoId: string; ambito: string; estado: 'ABIERTA' | 'RESUELTA'; detalle: unknown; creadaEn: string; actualizadaEn: string; resueltaEn: string | null; resueltaPor: string | null };
export type NotificacionReal = { id: string; tipo: string; enlace: string; creadoEn: string; leidaEn: string | null };
export type FiltrosAlertasReales = { estado?: '' | 'ABIERTA' | 'RESUELTA'; tipo?: string; severidad?: string; ambito?: string };
export type FiltrosNotificacionesReales = { leida?: '' | 'true' | 'false'; tipo?: string };
export function puedeReconocerFallo(alerta: Pick<AlertaReal, 'tipo' | 'estado'>) { return alerta.tipo === 'TRABAJO_FALLIDO' && alerta.estado === 'ABIERTA'; }
function consulta(filtros: object, permitidos: string[]) {
  const query = new URLSearchParams();
  for (const [campo, valor] of Object.entries(filtros)) if (permitidos.includes(campo) && typeof valor === 'string' && valor.trim()) query.set(campo, valor.trim());
  return query.size ? `?${query}` : '';
}
/** Solo enlaces relativos de Inventarios. No transforma una URL externa en navegación autorizada. */
export function enlaceNotificacion(enlace: string): string | null {
  if (!enlace.startsWith('/inventarios/') || /[\\\u0000-\u001f\u007f]/.test(enlace)) return null;
  try { const url = new URL(enlace, 'https://inventarios.local'); return url.origin === 'https://inventarios.local' && url.pathname.startsWith('/inventarios/') ? `${url.pathname}${url.search}${url.hash}` : null; } catch { return null; }
}
export function contextoNotificacion(enlace: string): { href: string; texto: string } | null {
  const seguro = enlaceNotificacion(enlace); if (!seguro) return null;
  const ruta = new URL(seguro, 'https://inventarios.local').pathname;
  // Los emisores ya publican detalles que este Frontend todavía no tiene: abrir el módulo real.
  if (/^\/inventarios\/movimientos\/[^/]+$/.test(ruta)) return { href: '/inventarios/movimientos', texto: 'Abrir módulo de movimientos' };
  if (/^\/inventarios\/bodega\/entregas\/[^/]+$/.test(ruta)) return { href: '/inventarios/bodega', texto: 'Abrir bodega y consultar entrega' };
  const publicadas = ['/inventarios/activos', '/inventarios/responsables', '/inventarios/movimientos', '/inventarios/traspasos-bajas', '/inventarios/bodega', '/inventarios/bodega/importacion', '/inventarios/documentos', '/inventarios/importaciones', '/inventarios/alertas', '/inventarios/auditoria', '/inventarios/trabajos', '/inventarios/ubicaciones'];
  if (publicadas.includes(ruta) || /^\/inventarios\/activos\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(ruta)) return { href: seguro, texto: 'Ir al contexto del evento' };
  return null;
}
export function contextoAlerta(alerta: Pick<AlertaReal, 'tipo' | 'recursoTipo' | 'recursoId'>): { href: string; texto: string } | null {
  if (['RESPONSABLE_SIN_COINCIDENCIAS', 'RESPONSABLE_MULTIPLE', 'CONFLICTO_TEMPORAL'].includes(alerta.tipo)) return { href: '/inventarios/responsables', texto: 'Revisar conciliación' };
  if (alerta.recursoTipo === 'Trabajo') return { href: '/inventarios/trabajos', texto: 'Consultar trabajos' };
  if (alerta.recursoTipo === 'Elemento') return { href: `/inventarios/activos/${encodeURIComponent(alerta.recursoId)}`, texto: 'Consultar elemento' };
  if (['MovimientoInterno', 'MovimientoInternoDetalle'].includes(alerta.recursoTipo)) return { href: '/inventarios/movimientos', texto: 'Revisar movimientos' };
  return null;
}
export const seguimientoRealApi = {
  alertas(filtros: FiltrosAlertasReales = {}, signal?: AbortSignal) { return request<AlertaReal[]>(`/alertas${consulta(filtros, ['estado', 'tipo', 'severidad', 'ambito'])}`, { signal }); },
  notificaciones(filtros: FiltrosNotificacionesReales = {}, signal?: AbortSignal) { return request<NotificacionReal[]>(`/notificaciones${consulta(filtros, ['leida', 'tipo'])}`, { signal }); },
  reconocerFallo(alerta: Pick<AlertaReal, 'id' | 'tipo' | 'estado'>) {
    if (!puedeReconocerFallo(alerta)) return Promise.reject(new Error('Esta condición debe resolverse desde su módulo de origen o ya está resuelta.'));
    return request<{ id: string; estado: 'RESUELTA' }>(`/alertas/${encodeURIComponent(alerta.id)}/resolver`, { method: 'POST' });
  },
  marcarLeida(id: string) { return request<{ notificacionId: string; usuarioId: string; leidaEn: string }>(`/notificaciones/${encodeURIComponent(id)}/leida`, { method: 'PATCH' }); },
  marcarTodasLeidas() { return request<{ actualizadas: number }>('/notificaciones/leer-todas', { method: 'PATCH' }); },
};
