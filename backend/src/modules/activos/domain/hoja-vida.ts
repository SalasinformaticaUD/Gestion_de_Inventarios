import { EstadoOperativo, EstadoResponsabilidad } from './estados';
import { normalizarPlaca } from './normalizar-placa';

export type CausaNoElegibilidadHojaVida = 'SIN_PLACA' | 'RESPONSABILIDAD_NO_CONFIRMADA' | 'ELEMENTO_NO_REPARABLE';

export interface DatosElegibilidadHojaVida {
  readonly placa: string | null;
  readonly estadoResponsabilidad: EstadoResponsabilidad;
  readonly profesorResponsableId: string | null;
  readonly estadoOperativo: EstadoOperativo;
  readonly referenciaFotografia: string | null;
}

export interface EvaluacionElegibilidadHojaVida {
  readonly elegible: boolean;
  readonly causas: ReadonlyArray<CausaNoElegibilidadHojaVida>;
  readonly fotografiaPendiente: boolean;
}

export interface MantenimientoParaHojaVida {
  readonly mantenimientoId?: string;
  readonly tipo: string;
  readonly descripcion: string;
  readonly responsable: string;
  readonly resultado: string | null;
  readonly realizadoEn: Date;
}

export interface ElementoParaHojaVida extends DatosElegibilidadHojaVida {
  readonly elementoId: string;
  readonly nombre: string;
  readonly ubicacionActual: string | null;
  readonly profesorResponsableNombre: string | null;
  readonly mantenimientos: ReadonlyArray<MantenimientoParaHojaVida>;
}

export interface MantenimientoHojaVidaDto {
  readonly mantenimientoId?: string;
  readonly tipo: string;
  readonly descripcion: string;
  readonly responsable: string;
  readonly resultado: string;
  readonly realizadoEn: string;
}

export interface HojaVidaDocumentalDto {
  readonly placa: string;
  readonly nombre: string;
  readonly ubicacionActual: string;
  readonly profesorResponsable: string;
  readonly fotografia: string;
  readonly mantenimientos: ReadonlyArray<MantenimientoHojaVidaDto>;
}

export interface ResultadoPrevisualizacionHojaVida {
  readonly evaluacion: EvaluacionElegibilidadHojaVida;
  readonly documento: HojaVidaDocumentalDto | null;
}

export function evaluarElegibilidadHojaVida(datos: DatosElegibilidadHojaVida): EvaluacionElegibilidadHojaVida {
  const causas: CausaNoElegibilidadHojaVida[] = [];
  if (normalizarPlaca(datos.placa) === null) causas.push('SIN_PLACA');
  if (datos.estadoResponsabilidad !== EstadoResponsabilidad.CONFIRMADO || datos.profesorResponsableId === null || datos.profesorResponsableId.trim() === '') {
    causas.push('RESPONSABILIDAD_NO_CONFIRMADA');
  }
  if (datos.estadoOperativo === EstadoOperativo.NO_REPARABLE) causas.push('ELEMENTO_NO_REPARABLE');
  return Object.freeze({
    elegible: causas.length === 0,
    causas: Object.freeze(causas),
    fotografiaPendiente: datos.referenciaFotografia === null || datos.referenciaFotografia.trim() === '',
  });
}

export function construirPrevisualizacionHojaVida(elemento: ElementoParaHojaVida): ResultadoPrevisualizacionHojaVida {
  const evaluacion = evaluarElegibilidadHojaVida(elemento);
  if (!evaluacion.elegible) return Object.freeze({ evaluacion, documento: null });

  const mantenimientos = elemento.mantenimientos.map((mantenimiento): MantenimientoHojaVidaDto => Object.freeze({
    ...(mantenimiento.mantenimientoId === undefined ? {} : { mantenimientoId: mantenimiento.mantenimientoId }),
    tipo: mantenimiento.tipo,
    descripcion: mantenimiento.descripcion,
    responsable: mantenimiento.responsable,
    resultado: mantenimiento.resultado ?? '',
    realizadoEn: mantenimiento.realizadoEn.toISOString(),
  }));
  const documento: HojaVidaDocumentalDto = Object.freeze({
    placa: elemento.placa ?? '',
    nombre: elemento.nombre,
    ubicacionActual: elemento.ubicacionActual ?? '',
    profesorResponsable: elemento.profesorResponsableNombre ?? '',
    fotografia: elemento.referenciaFotografia ?? '',
    mantenimientos: Object.freeze(mantenimientos),
  });
  return Object.freeze({ evaluacion, documento });
}
