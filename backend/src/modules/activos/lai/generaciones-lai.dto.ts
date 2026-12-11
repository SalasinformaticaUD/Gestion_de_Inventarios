import { BadRequestException } from '@nestjs/common';

export const SECCIONES_LAI = ['EQUIPOS', 'MOBILIARIO', 'EPC'] as const;
export type SeccionLai = typeof SECCIONES_LAI[number];
export const CAMPOS_ADMINISTRATIVOS_LAI = ['nombreFuncionario', 'sede', 'edificio', 'ualAsociada', 'codigoEspacio',
  'revisorNombre', 'revisorDocumento', 'profesionalNombre', 'profesionalDocumento', 'coordinadorNombre', 'coordinadorDocumento'] as const;
export interface SolicitudLai {
  aulaId: string;
  fechaCorte: string;
  claveIdempotencia: string;
  administrativos: Partial<Record<typeof CAMPOS_ADMINISTRATIVOS_LAI[number], string>>;
  secciones: { elementoId: string; seccion: SeccionLai }[];
}
export function parsearSolicitudLai(valor: unknown): SolicitudLai {
  const error = (campo: string): never => { throw new BadRequestException({ codigo: 'PARAMETRO_LAI_INVALIDO', campo }); };
  if (!valor || typeof valor !== 'object' || Array.isArray(valor)) return error('cuerpo');
  const cuerpo = valor as Record<string, unknown>;
  if (Object.keys(cuerpo).some((clave) => !['aulaId', 'fechaCorte', 'claveIdempotencia', 'administrativos', 'secciones'].includes(clave))) return error('cuerpo');
  if (typeof cuerpo.aulaId !== 'string' || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(cuerpo.aulaId)) return error('aulaId');
  if (typeof cuerpo.fechaCorte !== 'string' || !/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(cuerpo.fechaCorte) || !Number.isFinite(new Date(cuerpo.fechaCorte).getTime())) return error('fechaCorte');
  if (typeof cuerpo.claveIdempotencia !== 'string' || !cuerpo.claveIdempotencia.trim() || cuerpo.claveIdempotencia.length > 128) return error('claveIdempotencia');
  const administrativos = cuerpo.administrativos ?? {};
  if (!administrativos || typeof administrativos !== 'object' || Array.isArray(administrativos) ||
    Object.entries(administrativos).some(([clave, texto]) => !CAMPOS_ADMINISTRATIVOS_LAI.includes(clave as typeof CAMPOS_ADMINISTRATIVOS_LAI[number]) ||
      typeof texto !== 'string' || texto.length > 500 || /\p{Cc}/u.test(texto))) return error('administrativos');
  const secciones = cuerpo.secciones ?? [];
  if (!Array.isArray(secciones) || secciones.length > 1000 || secciones.some((item: unknown) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return true;
    const entrada = item as Record<string, unknown>;
    return Object.keys(entrada).some((clave) => !['elementoId', 'seccion'].includes(clave)) || typeof entrada.elementoId !== 'string' ||
      !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(entrada.elementoId) || !SECCIONES_LAI.includes(entrada.seccion as SeccionLai);
  })) return error('secciones');
  const normalizadas = (secciones as SolicitudLai['secciones']).map((item) => ({ elementoId: item.elementoId.toLowerCase(), seccion: item.seccion }));
  if (new Set(normalizadas.map((item) => item.elementoId)).size !== normalizadas.length) return error('secciones');
  return { aulaId: cuerpo.aulaId.toLowerCase(), fechaCorte: new Date(cuerpo.fechaCorte).toISOString(), claveIdempotencia: cuerpo.claveIdempotencia.trim(),
    administrativos, secciones: normalizadas.sort((a, b) => a.elementoId.localeCompare(b.elementoId)) };
}
