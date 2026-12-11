import type { GeneracionHojaVida } from '../api/hojasVidaApi';
export const generacionFinalizada = (g: GeneracionHojaVida) => ['COMPLETADO', 'FALLIDO', 'CANCELADO'].includes(g.estado);
export const pdfDisponible = (g: GeneracionHojaVida) => g.estado === 'COMPLETADO' && !!g.resultadoArchivoId;
export function validarGeneracionElemento(g: GeneracionHojaVida, elementoId: string) {
  if (g.metadatos?.elementoId !== elementoId) throw new Error('La generación no corresponde al elemento seleccionado.');
  return g;
}
export function conservarGeneracion(historial: GeneracionHojaVida[], actual: GeneracionHojaVida) {
  return historial.some((g) => g.id === actual.id) ? historial.map((g) => g.id === actual.id ? actual : g) : [...historial, actual];
}
