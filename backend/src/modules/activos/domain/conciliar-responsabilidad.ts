import { EstadoResponsabilidad } from './estados';

export interface CandidatoResponsabilidad {
  readonly profesorResponsableId: string;
  readonly inventarioProfesorId: string;
  readonly filaInventarioId: string;
}

export interface ResultadoConciliacionResponsabilidad {
  readonly estado: EstadoResponsabilidad;
  readonly candidatoConfirmado: CandidatoResponsabilidad | null;
  readonly candidatos: ReadonlyArray<CandidatoResponsabilidad>;
  readonly regla: 'SIN_PLACA' | 'SIN_COINCIDENCIAS' | 'COINCIDENCIA_UNICA' | 'COINCIDENCIAS_MULTIPLES';
}

export function conciliarResponsabilidad(
  placaNormalizada: string | null,
  candidatos: ReadonlyArray<CandidatoResponsabilidad>,
): ResultadoConciliacionResponsabilidad {
  if (placaNormalizada === null) {
    return Object.freeze({ estado: EstadoResponsabilidad.SIN_FUNCIONARIO, candidatoConfirmado: null, candidatos: Object.freeze([]), regla: 'SIN_PLACA' });
  }
  if (candidatos.length === 0) {
    return Object.freeze({ estado: EstadoResponsabilidad.PENDIENTE, candidatoConfirmado: null, candidatos: Object.freeze([]), regla: 'SIN_COINCIDENCIAS' });
  }
  const candidatosInmutables = Object.freeze(candidatos.map((candidato) => Object.freeze({ ...candidato })));
  if (candidatosInmutables.length === 1) {
    return Object.freeze({ estado: EstadoResponsabilidad.CONFIRMADO, candidatoConfirmado: candidatosInmutables[0] ?? null, candidatos: candidatosInmutables, regla: 'COINCIDENCIA_UNICA' });
  }
  return Object.freeze({ estado: EstadoResponsabilidad.INCONSISTENCIA, candidatoConfirmado: null, candidatos: candidatosInmutables, regla: 'COINCIDENCIAS_MULTIPLES' });
}
