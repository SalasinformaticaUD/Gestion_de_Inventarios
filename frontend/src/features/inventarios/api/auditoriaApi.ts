import { request } from './inventariosApi';

export const ACCIONES_AUDITORIA = ['CREATE', 'UPDATE', 'VERIFY', 'IMPORT', 'CONSOLIDATE', 'MOVE', 'CONFIRM', 'RESOLVE', 'TRANSFER', 'APPLY', 'DISCHARGE', 'RESTOCK', 'OPEN', 'DELIVER', 'ADJUST', 'EXPORT', 'PERMISSION_CHANGE'] as const;
export type FiltrosAuditoria = { actorId?: string; accion?: string; entidad?: string; entidadId?: string; correlationId?: string; desde?: string; hasta?: string };
export type EventoAuditoriaReal = { id: string; actorId: string; accion: string; entidad: string; entidadId: string; fuente: string; correlationId: string; creadoEn: string; valoresAntes: unknown; valoresDespues: unknown };
export function consultaAuditoria(filtros: FiltrosAuditoria, pagina: number, tamano: number) {
  if (!Number.isSafeInteger(pagina) || pagina < 1 || !Number.isSafeInteger(tamano) || tamano < 1 || tamano > 100) throw new Error('Revise página y tamaño (máximo 100).');
  const query = new URLSearchParams({ pagina: String(pagina), tamano: String(tamano) });
  for (const campo of ['actorId', 'accion', 'entidad', 'entidadId', 'correlationId'] as const) {
    const valor = filtros[campo]?.trim();
    if (valor) { if (valor.length > 128) throw new Error('Los filtros de texto admiten hasta 128 caracteres.'); query.set(campo, valor); }
  }
  if (filtros.accion && !ACCIONES_AUDITORIA.includes(filtros.accion as typeof ACCIONES_AUDITORIA[number])) throw new Error('Acción de auditoría inválida.');
  for (const campo of ['desde', 'hasta'] as const) if (filtros[campo]) {
    const fecha = new Date(filtros[campo]);
    if (!Number.isFinite(fecha.getTime())) throw new Error('Revise las fechas de consulta.');
    query.set(campo, fecha.toISOString());
  }
  if (query.has('desde') && query.has('hasta') && query.get('desde')! > query.get('hasta')!) throw new Error('La fecha inicial debe ser anterior o igual a la final.');
  return query.toString();
}
export const auditoriaApi = {
  listar: (filtros: FiltrosAuditoria, pagina = 1, tamano = 50, signal?: AbortSignal) => request<{ items: EventoAuditoriaReal[]; total: number; pagina: number; tamano: number }>(`/auditoria?${consultaAuditoria(filtros, pagina, tamano)}`, { signal }),
};
