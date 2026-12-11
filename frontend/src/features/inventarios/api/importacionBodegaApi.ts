import { request } from './inventariosApi';
import type { EstadoFilaImportacion } from '../types/importaciones';

export const CAMPOS_BODEGA = ['nombre', 'marca', 'presentacion', 'factorUnidades', 'existenciasCerradas', 'unidadesSueltas'] as const;
export type CampoBodega = typeof CAMPOS_BODEGA[number];
export type HojaBodega = { nombre: string; filaEncabezado: number; columnas: Partial<Record<CampoBodega, string>> };
export type MapeoBodega = { categoriaId: string; hojas: HojaBodega[] };
export type ImportacionBodega = { id: string; fuente: string; archivoId: string; estado: string; trabajoId?: string | null;
  opciones: MapeoBodega; advertenciaReimportacion?: boolean; resumen?: { total: number; clasificaciones: Record<string, number> } | null };
export type RegistroBodega = { id: string; hoja: string; fila: number; clasificacion: EstadoFilaImportacion; motivos: string[];
  valoresOriginales: Record<string, unknown>; valoresNormalizados: Record<string, unknown>;
  decision: 'PENDIENTE' | 'CONFIRMAR' | 'OMITIR'; consolidadoEn: string | null; errorCodigo: string | null;
  resultado: { insumoId?: string; saldoInicialNormalizado?: number } | null };
export type TrabajoBodega = { id: string; estado: 'PENDIENTE' | 'PROCESANDO' | 'COMPLETADO' | 'FALLIDO' | 'CANCELADO';
  progreso: number; errorCodigo?: string | null; correlationId?: string };
export type PaginaRegistrosBodega = { items: RegistroBodega[]; total: number; pagina: number; tamano: number };
export type InsumoImportado = { id: string; nombre: string; saldoNormalizado: number; existenciasCerradas: number; unidadesSueltas: number };

/** Este cliente siempre consume la API; nunca sustituye la importación por datos de demostración. */
export const importacionBodegaApi = {
  categorias(signal?: AbortSignal) { return request<{ id: string; nombre: string }[]>('/bodega/categorias', { signal }); },
  cargar(archivo: File) {
    const body = new FormData(); body.set('archivo', archivo); body.set('tipo', 'IMPORTACION');
    return request<{ id: string; nombreOriginal: string }>('/archivos', { method: 'POST', body });
  },
  crear(archivoId: string, opciones: MapeoBodega) {
    return request<ImportacionBodega>('/importaciones', { method: 'POST', body: JSON.stringify({ archivoId, fuente: 'INVENTARIO_BODEGA', opciones }) });
  },
  obtener(id: string, signal?: AbortSignal) { return request<ImportacionBodega>(`/importaciones/${encodeURIComponent(id)}`, { signal }); },
  procesar(id: string) { return request<TrabajoBodega>(`/importaciones/${encodeURIComponent(id)}/procesar`, { method: 'POST' }); },
  registros(id: string, pagina: number, clasificacion?: EstadoFilaImportacion, signal?: AbortSignal) {
    const query = new URLSearchParams({ pagina: String(pagina), tamano: '50' });
    if (clasificacion) query.set('clasificacion', clasificacion);
    return request<PaginaRegistrosBodega>(`/importaciones/${encodeURIComponent(id)}/registros?${query}`, { signal });
  },
  decidir(id: string, registroId: string, decision: 'CONFIRMAR' | 'OMITIR') {
    return request<RegistroBodega>(`/importaciones/${encodeURIComponent(id)}/registros/${encodeURIComponent(registroId)}/decision`, { method: 'POST', body: JSON.stringify({ decision }) });
  },
  consolidar(id: string, registros: string[], claveIdempotencia: string) {
    return request<TrabajoBodega>(`/importaciones/${encodeURIComponent(id)}/consolidar`, { method: 'POST', body: JSON.stringify({ registros, claveIdempotencia }) });
  },
  trabajo(id: string, signal?: AbortSignal) { return request<TrabajoBodega>(`/trabajos/${encodeURIComponent(id)}`, { signal }); },
  insumo(id: string) { return request<InsumoImportado>(`/bodega/insumos/${encodeURIComponent(id)}`); },
};
