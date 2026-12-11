import {
  EstadoAdministrativo,
  EstadoObsolescencia,
  EstadoOperativo,
  EstadoResponsabilidad,
  EstadoUbicacion,
} from './estados';

export enum ModuloOrigen {
  ACTIVOS = 'ACTIVOS',
  MOVIMIENTOS = 'MOVIMIENTOS',
  TRASPASOS = 'TRASPASOS',
  BAJAS = 'BAJAS',
  CONCILIACION = 'CONCILIACION',
  IMPORTACIONES = 'IMPORTACIONES',
  MANTENIMIENTO = 'MANTENIMIENTO',
}

export interface Transicion<TEstado extends string> {
  readonly desde: TEstado;
  readonly hacia: TEstado;
  readonly produce: ReadonlyArray<ModuloOrigen>;
}

function crearTransicion<TEstado extends string>(
  desde: TEstado,
  hacia: TEstado,
  modulos: ReadonlyArray<ModuloOrigen>,
): Transicion<TEstado> {
  return Object.freeze({
    desde,
    hacia,
    produce: Object.freeze([...modulos]),
  });
}

function crearTransicionesEntreEstados<TEstado extends string>(
  estados: ReadonlyArray<TEstado>,
  modulos: ReadonlyArray<ModuloOrigen>,
): ReadonlyArray<Transicion<TEstado>> {
  return Object.freeze(
    estados.reduce<ReadonlyArray<Transicion<TEstado>>>(
      (transiciones, desde) =>
        transiciones.concat(
          estados
            .filter((hacia) => hacia !== desde)
            .map((hacia) => crearTransicion(desde, hacia, modulos)),
        ),
      [],
    ),
  );
}

const estadosOperativos: ReadonlyArray<EstadoOperativo> = Object.freeze([
  EstadoOperativo.FUNCIONANDO,
  EstadoOperativo.FUNCIONANDO_CON_NOVEDAD,
  EstadoOperativo.DANADO,
  EstadoOperativo.EN_MANTENIMIENTO,
  EstadoOperativo.NO_VERIFICADO,
  EstadoOperativo.NO_REPARABLE,
]);

const estadosObsolescencia: ReadonlyArray<EstadoObsolescencia> = Object.freeze([
  EstadoObsolescencia.NO_DETERMINADA,
  EstadoObsolescencia.NO_OBSOLETO,
  EstadoObsolescencia.OBSOLETO_FUNCIONAL,
  EstadoObsolescencia.OBSOLETO_TECNOLOGICO,
  EstadoObsolescencia.OBSOLETO_FUNCIONAL_Y_TECNOLOGICO,
]);

const estadosResponsabilidad: ReadonlyArray<EstadoResponsabilidad> = Object.freeze([
  EstadoResponsabilidad.CONFIRMADO,
  EstadoResponsabilidad.PENDIENTE,
  EstadoResponsabilidad.INCONSISTENCIA,
  EstadoResponsabilidad.SIN_FUNCIONARIO,
]);

/**
 * Propuesta pendiente de validar: no se publica una transición de
 * DADO_DE_BAJA a VIGENTE.
 */
export const TRANSICIONES_ADMINISTRATIVAS: ReadonlyArray<
  Transicion<EstadoAdministrativo>
> = Object.freeze([
  crearTransicion(
    EstadoAdministrativo.VIGENTE,
    EstadoAdministrativo.DADO_DE_BAJA,
    [ModuloOrigen.BAJAS],
  ),
]);

export const TRANSICIONES_OPERATIVAS: ReadonlyArray<
  Transicion<EstadoOperativo>
> = crearTransicionesEntreEstados(estadosOperativos, [
  ModuloOrigen.ACTIVOS,
  ModuloOrigen.MANTENIMIENTO,
]);

export const TRANSICIONES_OBSOLESCENCIA: ReadonlyArray<
  Transicion<EstadoObsolescencia>
> = crearTransicionesEntreEstados(estadosObsolescencia, [ModuloOrigen.ACTIVOS]);

export const TRANSICIONES_UBICACION: ReadonlyArray<Transicion<EstadoUbicacion>> =
  Object.freeze([
    crearTransicion(
      EstadoUbicacion.EN_UBICACION,
      EstadoUbicacion.EN_TRANSITO,
      [ModuloOrigen.MOVIMIENTOS],
    ),
    crearTransicion(
      EstadoUbicacion.EN_TRANSITO,
      EstadoUbicacion.EN_UBICACION,
      [ModuloOrigen.MOVIMIENTOS],
    ),
    crearTransicion(
      EstadoUbicacion.EN_TRANSITO,
      EstadoUbicacion.CON_NOVEDAD_DE_TRASLADO,
      [ModuloOrigen.MOVIMIENTOS],
    ),
    crearTransicion(
      EstadoUbicacion.CON_NOVEDAD_DE_TRASLADO,
      EstadoUbicacion.EN_UBICACION,
      [ModuloOrigen.MOVIMIENTOS],
    ),
  ]);

export const TRANSICIONES_RESPONSABILIDAD: ReadonlyArray<
  Transicion<EstadoResponsabilidad>
> = Object.freeze(
  estadosResponsabilidad.reduce<ReadonlyArray<Transicion<EstadoResponsabilidad>>>(
    (transiciones, desde) =>
      transiciones.concat(
        estadosResponsabilidad
          .filter((hacia) => hacia !== desde)
          .map((hacia) =>
            crearTransicion(
              desde,
              hacia,
              hacia === EstadoResponsabilidad.CONFIRMADO
                ? [ModuloOrigen.CONCILIACION, ModuloOrigen.TRASPASOS]
                : [ModuloOrigen.CONCILIACION],
            ),
          ),
      ),
    [],
  ),
);

/**
 * Determina si un módulo está autorizado para producir una transición publicada.
 */
export function puedeTransicionar<TEstado extends string>(
  tabla: ReadonlyArray<Transicion<TEstado>>,
  desde: TEstado,
  hacia: TEstado,
  modulo: ModuloOrigen,
): boolean {
  if (desde === hacia) {
    return false;
  }

  return tabla.some(
    (transicion) =>
      transicion.desde === desde &&
      transicion.hacia === hacia &&
      transicion.produce.includes(modulo),
  );
}
