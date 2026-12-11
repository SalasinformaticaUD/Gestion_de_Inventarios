import { request } from './inventariosApi';
import { hojasVidaApi } from './hojasVidaApi';
export type VistaHojasVidaAula = { aulaId: string; documentos: { elementoId: string; documento: { placa: string; nombre: string }; fotografiaPendiente: boolean }[]; excluidos: { elementoId: string; causas: string[] }[] };
export type LoteHojasVida = {
  id: string; estado: string; estadoResultado: 'EN_CURSO' | 'COMPLETO' | 'INCOMPLETO'; progreso: number;
  totales: { elegibles: number; excluidos: number; generados: number; fallidos: number };
  excluidos: { elementoId: string; placa: string | null; motivos: string[] }[];
  metadatos: { aulaId: string; capturadaEn: string };
  resultados: { id: string; elementoId: string; placa: string | null; estado: string; errorCodigo: string | null; descarga: string | null }[];
};
export const loteEnCurso = (lote: LoteHojasVida) => ['PENDIENTE', 'PROCESANDO'].includes(lote.estado) && lote.estadoResultado === 'EN_CURSO';
export const hojasVidaAulaApi = {
  previsualizar: (aulaId: string) => request<VistaHojasVidaAula>(`/hojas-vida/previsualizacion-lote?${new URLSearchParams({ aulaId })}`),
  generar: (aulaId: string, claveIdempotencia: string) => request<LoteHojasVida>('/documentos/generaciones', { method: 'POST', body: JSON.stringify({ tipo: 'HOJA_VIDA', solicitud: { aulaId, claveIdempotencia } }) }),
  async consultar(id: string) {
    const lote = await request<LoteHojasVida>(`/documentos/generaciones/${encodeURIComponent(id)}`);
    if (!lote.totales || !Array.isArray(lote.resultados) || !Array.isArray(lote.excluidos)) throw new Error('El ID consultado no corresponde a un lote de hojas de vida por aula.');
    return lote;
  },
  descargar: (id: string) => hojasVidaApi.descargar(id),
};
