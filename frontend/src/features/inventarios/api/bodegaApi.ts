import { request } from './inventariosApi';

export type InsumoReal = { id: string; nombre: string; marca?: string | null; presentacion: string; factorUnidades: number; existenciasCerradas: number; unidadesSueltas: number; saldoNormalizado: number; porcentaje: number; nivel: string; categoria: { id: string; nombre: string } };
export type EntregaReal = { id: string; receptorNombre: string; estado: string; detalles: { id: string; insumoId: string; solicitada: number; entregada?: number | null; observacion?: string | null; insumo?: InsumoReal }[] };
export type KardexReal = { id: string; tipo: string; cerradasDelta: number; unidadesDelta: number; saldoNormalizado: number; creadoEn: string; motivo?: string; observacion?: string };
export type AlertaCategoriaReal = { categoriaId: string; categoria: string; saldoNormalizado: number; inventarioInicialNormalizado: number; porcentaje: number; nivel: string; recomendacion: string };
export const bodegaApi = {
  categorias: () => request<{ id: string; nombre: string }[]>('/bodega/categorias'),
  insumos: (buscar = '') => request<InsumoReal[]>(`/bodega/insumos?${new URLSearchParams({ buscar })}`),
  kardex: (id: string) => request<KardexReal[]>(`/bodega/insumos/${encodeURIComponent(id)}/kardex`),
  alertasCategoria: () => request<AlertaCategoriaReal[]>('/bodega/alertas-categoria'),
  operar: (id: string, operacion: 'aperturas' | 'reabastecimientos' | 'ajustes', datos: Record<string, string | number>) => request(`/bodega/insumos/${encodeURIComponent(id)}/${operacion}`, { method: 'POST', body: JSON.stringify(datos) }),
  entregas: () => request<EntregaReal[]>('/bodega/entregas'),
  entrega: (id: string) => request<EntregaReal>(`/bodega/entregas/${encodeURIComponent(id)}`),
  crearEntrega: (datos: { receptorNombre: string; receptorIdentificacion?: string; receptorDependencia?: string; receptorContacto?: string; detalles: { insumoId: string; solicitada: number }[] }) => request<EntregaReal>('/bodega/entregas', { method: 'POST', body: JSON.stringify(datos) }),
  confirmar: (id: string, detalles: { detalleId: string; entregada: number; observacion: string }[]) => request<EntregaReal>(`/bodega/entregas/${encodeURIComponent(id)}/confirmar`, { method: 'POST', body: JSON.stringify({ detalles }) }),
};
