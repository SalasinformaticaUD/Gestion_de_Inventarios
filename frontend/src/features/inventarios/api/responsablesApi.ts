import { request } from './inventariosApi';
import { descargarArchivoTecnico } from './archivosTecnicosApi';
export type ProfesorReal = { id: string; nombre: string };
export type InventarioOficial = { id: string; version: number; fechaFuente: string; fechaCarga: string; vigenteHasta: string | null; referenciaArchivo: string };
export type ElementoResponsable = { id: string; nombre: string; placa: string | null; estadoResponsabilidad: string };
export type GrupoResponsabilidad = 'confirmados' | 'pendientes' | 'inconsistencias' | 'bajas';
export type ElementosProfesor = Record<GrupoResponsabilidad, ElementoResponsable[]> & { totales: Record<GrupoResponsabilidad, number> };
export type PendienteReal = ElementoResponsable & { campoFaltante: string | null; severidad: string; estadoRevision: string };
export type ConflictoReal = { elemento: { id: string; placa: string | null; estadoResponsabilidad: string; asignacionesResponsable: { fuente: string; vigenteDesde: string; profesorResponsable: ProfesorReal | null }[] }; candidatos: { id: string; numeroFila: number; descripcionLiteral: string; inventarioProfesor: { id: string; version: number; fechaFuente: string; profesorResponsable: ProfesorReal } }[]; ultimaDecision: { creadoEn: string; valoresDespues: Record<string, unknown> } | null; alertas: { tipo: string; severidad: string; estado: string; creadaEn: string; actualizadaEn: string; resueltaEn: string | null }[] };
export type TrabajoConciliacion = { id: string; tipo?: string; estado: string; progreso: number; errorCodigo?: string | null; resultado?: { procesados?: number; modificados?: number } | null };
export const responsablesApi = {
  profesores: () => request<ProfesorReal[]>('/profesores-responsables'),
  guardarProfesor: (nombre: string, id?: string) => request<ProfesorReal>(`/profesores-responsables${id ? `/${encodeURIComponent(id)}` : ''}`, { method: id ? 'PATCH' : 'POST', body: JSON.stringify({ nombre }) }),
  inventarios: (id: string) => request<InventarioOficial[]>(`/profesores-responsables/${encodeURIComponent(id)}/inventarios`),
  elementos: (id: string) => request<ElementosProfesor>(`/profesores-responsables/${encodeURIComponent(id)}/elementos?agrupado=true`),
  filas: (id: string) => request<{ id: string; numeroFila: number; placa: string | null; descripcionLiteral: string }[]>(`/inventarios-profesores/${encodeURIComponent(id)}/filas`),
  original: (id: string) => descargarArchivoTecnico(`/inventarios-profesores/${encodeURIComponent(id)}/original/descarga`),
  pendientes: (pagina: number, filtros: Record<string, string> = {}) => { const query = new URLSearchParams({ pagina: String(pagina), tamano: '25' }); for (const [k, v] of Object.entries(filtros)) if (v) query.set(k, v); return request<{ items: PendienteReal[]; total: number }>(`/conciliacion/pendientes?${query}`); },
  conflicto: (id: string) => request<ConflictoReal>(`/conciliacion/conflictos/${encodeURIComponent(id)}`),
  resolver: (id: string, profesorResponsableId: string, justificacion: string) => request(`/conciliacion/conflictos/${encodeURIComponent(id)}/resolver`, { method: 'POST', body: JSON.stringify({ profesorResponsableId, justificacion }) }),
  conciliar: (id: string) => request(`/conciliacion/elementos/${encodeURIComponent(id)}`, { method: 'POST', body: '{}' }),
  conciliarInventario: (id: string, claveIdempotencia: string) => request<TrabajoConciliacion>(`/conciliacion/inventarios/${encodeURIComponent(id)}`, { method: 'POST', body: JSON.stringify({ claveIdempotencia }) }),
  trabajo: (id: string) => request<TrabajoConciliacion>(`/trabajos/${encodeURIComponent(id)}`),
};
