import {
  EstadoAdministrativo,
  EstadoObsolescencia,
  EstadoResponsabilidad,
  EstadoUbicacion,
} from './estados';
import {
  ModuloOrigen,
  puedeTransicionar,
  TRANSICIONES_ADMINISTRATIVAS,
  TRANSICIONES_OBSOLESCENCIA,
  TRANSICIONES_RESPONSABILIDAD,
  TRANSICIONES_UBICACION,
} from './transiciones';

declare const describe: (nombre: string, especificacion: () => void) => void;
declare const it: (nombre: string, especificacion: () => void) => void;
declare const expect: (valor: unknown) => { toBe(esperado: unknown): void };

describe('puedeTransicionar', () => {
  it('permite que Bajas cambie Vigente a Dado de baja', () => {
    expect(
      puedeTransicionar(
        TRANSICIONES_ADMINISTRATIVAS,
        EstadoAdministrativo.VIGENTE,
        EstadoAdministrativo.DADO_DE_BAJA,
        ModuloOrigen.BAJAS,
      ),
    ).toBe(true);
  });

  it('no permite volver de Dado de baja a Vigente', () => {
    expect(
      puedeTransicionar(
        TRANSICIONES_ADMINISTRATIVAS,
        EstadoAdministrativo.DADO_DE_BAJA,
        EstadoAdministrativo.VIGENTE,
        ModuloOrigen.BAJAS,
      ),
    ).toBe(false);
  });

  it('autoriza a Movimientos, pero no a Traspasos, para iniciar un traslado', () => {
    expect(
      puedeTransicionar(
        TRANSICIONES_UBICACION,
        EstadoUbicacion.EN_UBICACION,
        EstadoUbicacion.EN_TRANSITO,
        ModuloOrigen.MOVIMIENTOS,
      ),
    ).toBe(true);
    expect(
      puedeTransicionar(
        TRANSICIONES_UBICACION,
        EstadoUbicacion.EN_UBICACION,
        EstadoUbicacion.EN_TRANSITO,
        ModuloOrigen.TRASPASOS,
      ),
    ).toBe(false);
  });

  it('permite que Conciliación confirme una responsabilidad pendiente', () => {
    expect(
      puedeTransicionar(
        TRANSICIONES_RESPONSABILIDAD,
        EstadoResponsabilidad.PENDIENTE,
        EstadoResponsabilidad.CONFIRMADO,
        ModuloOrigen.CONCILIACION,
      ),
    ).toBe(true);
  });

  it('permite que Activos cambie la obsolescencia y rechaza a Mantenimiento', () => {
    expect(
      puedeTransicionar(
        TRANSICIONES_OBSOLESCENCIA,
        EstadoObsolescencia.NO_DETERMINADA,
        EstadoObsolescencia.OBSOLETO_FUNCIONAL_Y_TECNOLOGICO,
        ModuloOrigen.ACTIVOS,
      ),
    ).toBe(true);
    expect(
      puedeTransicionar(
        TRANSICIONES_OBSOLESCENCIA,
        EstadoObsolescencia.NO_DETERMINADA,
        EstadoObsolescencia.OBSOLETO_FUNCIONAL_Y_TECNOLOGICO,
        ModuloOrigen.MANTENIMIENTO,
      ),
    ).toBe(false);
  });

  it('rechaza una transición al mismo estado', () => {
    expect(
      puedeTransicionar(
        TRANSICIONES_RESPONSABILIDAD,
        EstadoResponsabilidad.PENDIENTE,
        EstadoResponsabilidad.PENDIENTE,
        ModuloOrigen.CONCILIACION,
      ),
    ).toBe(false);
  });
});
