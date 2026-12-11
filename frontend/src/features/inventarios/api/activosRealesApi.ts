import { request } from './inventariosApi';

export const ESTADOS_ACTIVOS = {
  administrativo: ['VIGENTE', 'DADO_DE_BAJA'],
  operativo: ['FUNCIONANDO', 'FUNCIONANDO_CON_NOVEDAD', 'DANADO', 'EN_MANTENIMIENTO', 'NO_VERIFICADO', 'NO_REPARABLE'],
  obsolescencia: ['NO_DETERMINADA', 'NO_OBSOLETO', 'OBSOLETO_FUNCIONAL', 'OBSOLETO_TECNOLOGICO', 'OBSOLETO_FUNCIONAL_Y_TECNOLOGICO'],
  ubicacion: ['EN_UBICACION', 'EN_TRANSITO', 'CON_NOVEDAD_DE_TRASLADO'],
  responsabilidad: ['CONFIRMADO', 'PENDIENTE', 'INCONSISTENCIA', 'SIN_FUNCIONARIO'],
} as const;
export type EstadosActuales = { [K in keyof typeof ESTADOS_ACTIVOS]: typeof ESTADOS_ACTIVOS[K][number] };
export type ActivoResumenReal = { id: string; nombre: string; placa: string | null; ubicacionActualId: string | null; estadoAdministrativo: EstadosActuales['administrativo']; estadoUbicacion: EstadosActuales['ubicacion'] };
export type ActivoDetalleReal = ActivoResumenReal & { estados: EstadosActuales; ubicacionActual: { id: string; nombre: string } | null; responsableActual: { id: string; nombre: string } | null };
export const TIPOS_UBICACION = ['AULA', 'LABORATORIO', 'BODEGA', 'OTRO'] as const;
export type UbicacionReal = { id: string; nombre: string; tipo: typeof TIPOS_UBICACION[number]; vigenteDesde: string; vigenteHasta: string | null };
export type PaginaReal<T> = { items: T[]; total: number; pagina: number; tamano: number };
export type FiltrosActivosReales = { buscar?: string; placa?: string; ubicacionId?: string; aulaId?: string; profesorId?: string; estado?: string };
export type AltaActivoReal = { nombre: string; ubicacionId: string; placa?: string | null; atributosTecnicos?: Record<string, string> };
export type EdicionActivoReal = { nombre?: string; placa?: string | null; estadoOperativo?: EstadosActuales['operativo']; estadoObsolescencia?: EstadosActuales['obsolescencia']; atributosTecnicos?: Record<string, string> };
export function consultaActivosReales(filtros: FiltrosActivosReales, pagina: number, tamano: number) {
  if (!Number.isSafeInteger(pagina) || pagina < 1 || !Number.isSafeInteger(tamano) || tamano < 1 || tamano > 100) throw new Error('Revise la página y el tamaño (máximo 100).');
  const query = new URLSearchParams({ pagina: String(pagina), tamano: String(tamano) });
  for (const campo of ['ubicacionId', 'aulaId', 'profesorId'] as const) {
    const valor = filtros[campo]?.trim();
    if (valor && !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(valor)) throw new Error('Use un ID UUID válido para aula, ubicación o profesor.');
  }
  if (filtros.estado && !(Object.values(ESTADOS_ACTIVOS).flat() as readonly string[]).includes(filtros.estado)) throw new Error('Seleccione un estado del inventario válido.');
  for (const campo of ['buscar', 'placa', 'ubicacionId', 'aulaId', 'profesorId', 'estado'] as const) if (filtros[campo]?.trim()) query.set(campo, filtros[campo]!.trim());
  return query.toString();
}
export function restaurarConsultaActivos(valor: string | null): { filtros: FiltrosActivosReales; pagina: number; tamano: number } | null {
  try {
    if (!valor) return null;
    const guardado = JSON.parse(valor);
    if (!guardado || !guardado.filtros || typeof guardado.filtros !== 'object' || Array.isArray(guardado.filtros)) return null;
    const filtros: FiltrosActivosReales = {};
    for (const campo of ['buscar', 'placa', 'ubicacionId', 'aulaId', 'profesorId', 'estado'] as const) if (typeof guardado.filtros[campo] === 'string') filtros[campo] = guardado.filtros[campo];
    consultaActivosReales(filtros, guardado.pagina, guardado.tamano);
    return { filtros, pagina: guardado.pagina, tamano: guardado.tamano };
  } catch { return null; }
}
export const activosRealesApi = {
  listar: (filtros: FiltrosActivosReales, pagina = 1, tamano = 25, signal?: AbortSignal) => request<PaginaReal<ActivoResumenReal>>(`/elementos?${consultaActivosReales(filtros, pagina, tamano)}`, { signal }),
  detalle: (id: string, signal?: AbortSignal) => request<ActivoDetalleReal>(`/elementos/${encodeURIComponent(id)}`, { signal }),
  crear: (entrada: AltaActivoReal) => request<ActivoDetalleReal>('/elementos', { method: 'POST', body: JSON.stringify({ nombre: entrada.nombre, ubicacionId: entrada.ubicacionId, ...(entrada.placa === undefined ? {} : { placa: entrada.placa }), ...(entrada.atributosTecnicos === undefined ? {} : { atributosTecnicos: entrada.atributosTecnicos }) }) }),
  editar: (id: string, entrada: EdicionActivoReal) => request<ActivoDetalleReal>(`/elementos/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ ...(entrada.nombre === undefined ? {} : { nombre: entrada.nombre }), ...(entrada.placa === undefined ? {} : { placa: entrada.placa }), ...(entrada.estadoOperativo === undefined ? {} : { estadoOperativo: entrada.estadoOperativo }), ...(entrada.estadoObsolescencia === undefined ? {} : { estadoObsolescencia: entrada.estadoObsolescencia }), ...(entrada.atributosTecnicos === undefined ? {} : { atributosTecnicos: entrada.atributosTecnicos }) }) }),
  observar: (id: string, texto: string) => request(`/elementos/${encodeURIComponent(id)}/observaciones`, { method: 'POST', body: JSON.stringify({ texto }) }),
  verificar: (id: string, entrada: { ubicacionObservadaId: string; estadoAdministrativo: EstadosActuales['administrativo']; estadoOperativo: EstadosActuales['operativo']; estadoObsolescencia: EstadosActuales['obsolescencia']; estadoUbicacion: EstadosActuales['ubicacion']; estadoResponsabilidad: EstadosActuales['responsabilidad']; observacion?: string; evidenciaIds: string[] }) => request(`/elementos/${encodeURIComponent(id)}/verificaciones`, { method: 'POST', body: JSON.stringify(entrada) }),
  ubicaciones: (pagina = 1, tamano = 25, signal?: AbortSignal) => request<PaginaReal<UbicacionReal>>(`/ubicaciones?pagina=${pagina}&tamano=${tamano}`, { signal }),
  async catalogoUbicaciones(signal?: AbortSignal) {
    const items: UbicacionReal[] = []; let pagina = 1; let total = Infinity;
    while (items.length < total) { const r = await activosRealesApi.ubicaciones(pagina++, 100, signal); items.push(...r.items); total = r.total; if (!r.items.length) break; }
    return items;
  },
  crearUbicacion: (nombre: string, tipo: UbicacionReal['tipo']) => request<UbicacionReal>('/ubicaciones', { method: 'POST', body: JSON.stringify({ nombre, tipo }) }),
  renombrarUbicacion: (id: string, nombre: string) => request<UbicacionReal>(`/ubicaciones/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ nombre }) }),
};
