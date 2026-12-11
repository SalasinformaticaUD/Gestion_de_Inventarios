import type { EventoTecnico } from '../api/archivosTecnicosApi';

/** Refleja la disponibilidad de verificación, distinta de la regla de mantenimiento. */
export function evidenciasParaVerificacion(eventos: EventoTecnico[]) {
  const ids = new Set<string>();
  return eventos.filter((e) => {
    if (e.tipo !== 'EVIDENCIA' || e.verificacionId !== null || ids.has(e.id)) return false;
    ids.add(e.id); return true;
  });
}
