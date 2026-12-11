import { request } from './inventariosApi';
import { importacionBodegaApi } from './importacionBodegaApi';
import type { RegistroBodega, TrabajoBodega } from './importacionBodegaApi';
export type HojaProfesor = { nombre: string; filaEncabezado: number; columnas: { placa: string; descripcion: string } };
export type MapeoProfesor = { profesorResponsableId: string; fechaFuente: string; hojas: HojaProfesor[] };
export type ImportacionProfesor = { id: string; fuente: string; estado: string; archivoId: string; opciones: MapeoProfesor; trabajoId?: string | null; advertenciaReimportacion?: boolean; resumen?: { total: number; clasificaciones: Record<string, number> } | null };
export type BorradorProfesor = { importacionId: string; estado: 'BORRADOR' | 'PUBLICADO'; inventarioPublicadoId: string | null; publicadoEn: string | null };
export type RegistroProfesor = Omit<RegistroBodega, 'resultado'> & { resultado: { borradorId?: string } | null };
export function validarMapeoProfesor(m: MapeoProfesor): MapeoProfesor {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(m.profesorResponsableId)) throw new Error('Seleccione un profesor existente.');
  const fecha = new Date(m.fechaFuente);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(m.fechaFuente) || !Number.isFinite(fecha.getTime()) || fecha.toISOString().slice(0, 10) !== m.fechaFuente) throw new Error('Indique una fecha de fuente válida.');
  if (!m.hojas.length || m.hojas.length > 20) throw new Error('Declare entre una y veinte hojas.');
  const hojas = m.hojas.map((h) => {
    const placa = h.columnas.placa.trim().toUpperCase(); const descripcion = h.columnas.descripcion.trim().toUpperCase();
    if (!h.nombre.trim() || !Number.isSafeInteger(h.filaEncabezado) || h.filaEncabezado < 1 || !/^[A-Z]{1,2}$/.test(placa) || !/^[A-Z]{1,2}$/.test(descripcion) || placa === descripcion) throw new Error('Revise nombre exacto de hoja, fila de encabezado y columnas distintas (A–ZZ).');
    return { nombre: h.nombre.trim(), filaEncabezado: h.filaEncabezado, columnas: { placa, descripcion } };
  });
  if (new Set(hojas.map((h) => h.nombre)).size !== hojas.length) throw new Error('No repita hojas.');
  return { ...m, hojas };
}
/** Reutiliza las operaciones comunes de staging; publicación específica del Núcleo. */
export const importacionProfesoresApi = {
  cargar: importacionBodegaApi.cargar,
  crear: (archivoId: string, opciones: MapeoProfesor) => request<ImportacionProfesor>('/importaciones', { method: 'POST', body: JSON.stringify({ archivoId, fuente: 'INVENTARIO_PROFESOR', opciones }) }),
  obtener: (id: string) => request<ImportacionProfesor>(`/importaciones/${encodeURIComponent(id)}`),
  procesar: importacionBodegaApi.procesar,
  registros: (id: string, pagina: number) => request<{ items: RegistroProfesor[]; total: number }>(`/importaciones/${encodeURIComponent(id)}/registros?pagina=${pagina}&tamano=50`),
  decidir: importacionBodegaApi.decidir,
  consolidar: importacionBodegaApi.consolidar,
  trabajo: importacionBodegaApi.trabajo,
  borrador: (id: string) => request<BorradorProfesor>(`/inventarios-profesores/importaciones/${encodeURIComponent(id)}/borrador`),
  publicar: (id: string) => request<TrabajoBodega>(`/inventarios-profesores/importaciones/${encodeURIComponent(id)}/publicar`, { method: 'POST' }),
};
