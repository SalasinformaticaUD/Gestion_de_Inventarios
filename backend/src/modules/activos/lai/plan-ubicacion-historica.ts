export interface PeriodoUbicacion { id: string; ubicacionId: string; vigenteDesde: Date; vigenteHasta: Date | null }
export interface HechoPosterior { fecha: Date; fuente: string; id: string; ubicacionId?: string }
/** Intervalos [desde,hasta). Nunca corta, mueve ni reescribe una asignación existente. */
export function planUbicacionHistorica(entrada: {
  ubicacionId: string; fecha: Date; vigenteDesde: Date; vigenteHasta: Date | null;
  ubicacionActualId: string | null; estadoUbicacion: string; periodos: PeriodoUbicacion[]; posteriores: HechoPosterior[];
}) {
  const { fecha, ubicacionId, periodos } = entrada;
  if (Number.isNaN(fecha.getTime()) || fecha.getTime() > Date.now()) return { permitido: false as const, motivo: 'FECHA_EFECTIVA_INVALIDA' };
  if (entrada.vigenteHasta && fecha >= entrada.vigenteHasta) return { permitido: false as const, motivo: 'LAI_POSTERIOR_A_BAJA', vigenteHasta: entrada.vigenteHasta.toISOString() };
  if (entrada.posteriores.some((p) => p.fecha.getTime() === fecha.getTime())) return { permitido: false as const, motivo: 'HECHOS_FISICOS_EN_MISMO_INSTANTE' };
  const cubre = periodos.filter((p) => p.vigenteDesde <= fecha && (!p.vigenteHasta || p.vigenteHasta > fecha));
  if (cubre.length > 1) return { permitido: false as const, motivo: 'HISTORIA_UBICACION_INCONSISTENTE' };
  if (cubre.length) return cubre[0].ubicacionId === ubicacionId
    ? { permitido: true as const, operacion: 'CORROBORAR' as const, asignacionId: cubre[0].id, hasta: cubre[0].vigenteHasta, cambiaActual: false }
    : { permitido: false as const, motivo: 'UBICACION_HISTORICA_DISCREPANTE', existente: cubre[0], propuesta: { ubicacionId, fecha } };
  const limites = [entrada.vigenteHasta, ...periodos.filter((p) => p.vigenteDesde > fecha).map((p) => p.vigenteDesde),
    ...entrada.posteriores.filter((p) => p.fecha > fecha).map((p) => p.fecha)].filter((v): v is Date => !!v).sort((a, b) => a.getTime() - b.getTime());
  const hasta = limites[0] ?? null;
  if (!hasta && (entrada.ubicacionActualId !== null || entrada.estadoUbicacion !== 'EN_UBICACION')) return { permitido: false as const, motivo: 'NO_SE_PUEDE_REEMPLAZAR_UBICACION_O_TRANSITO_ACTUAL' };
  return { permitido: true as const, operacion: 'INSERTAR' as const, hasta, cambiaActual: !hasta,
    ampliarExistenciaDesde: fecha < entrada.vigenteDesde };
}
