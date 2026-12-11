import type { EventoTecnico } from '../api/archivosTecnicosApi';
import type { CorreccionMantenimiento, MantenimientoHojaVida } from '../api/hojasVidaApi';

/** La disponibilidad definitiva se revalida en la transacción del backend. */
export function evidenciasParaMantenimiento(eventos: EventoTecnico[], mantenimientos: MantenimientoHojaVida[]) {
  // Sin la colección de vínculos no se puede asegurar que una evidencia esté libre.
  if (mantenimientos.some((m) => !Array.isArray(m.evidencias))) return [];
  const vinculadas = new Set(mantenimientos.flatMap((m) => m.evidencias!.map((e) => e.id)));
  const vistas = new Set<string>();
  return eventos.filter((evento) => {
    if (evento.tipo !== 'EVIDENCIA' || evento.verificacionId !== null || vinculadas.has(evento.id) || vistas.has(evento.id)) return false;
    vistas.add(evento.id); return true;
  });
}

export function cambiosMantenimiento(actual: Pick<MantenimientoHojaVida, 'descripcion' | 'resultado'>, descripcion: string, resultado: string): CorreccionMantenimiento {
  const cambios: CorreccionMantenimiento = {};
  if (descripcion.trim() !== actual.descripcion) cambios.descripcion = descripcion.trim();
  if (resultado.trim() !== (actual.resultado ?? '')) cambios.resultado = resultado.trim();
  if (Object.values(cambios).some((valor) => !valor)) throw new Error('La corrección no permite borrar la descripción ni el resultado.');
  if (!Object.keys(cambios).length) throw new Error('No hay cambios para guardar.');
  return cambios;
}
