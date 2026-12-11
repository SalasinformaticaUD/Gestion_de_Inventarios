import {
  ACTIVOS_API,
  type ActivosApi,
  type CambioResponsabilidadCmd,
  type CambioUbicacionCmd,
  type ElementoDetalle,
  type ElementoResumen,
} from './activos-api';
import {
  EstadoAdministrativo,
  EstadoObsolescencia,
  EstadoOperativo,
  EstadoResponsabilidad,
  EstadoUbicacion,
} from '../domain/estados';

const elementoResumen: ElementoResumen = {
  id: '00000000-0000-0000-0000-000000000001',
  nombre: 'Elemento de prueba',
  placa: null,
  ubicacionActualId: null,
  estadoAdministrativo: EstadoAdministrativo.VIGENTE,
  estadoUbicacion: EstadoUbicacion.EN_UBICACION,
};

const elementoDetalle: ElementoDetalle = {
  ...elementoResumen,
  estados: {
    administrativo: EstadoAdministrativo.VIGENTE,
    operativo: EstadoOperativo.NO_VERIFICADO,
    obsolescencia: EstadoObsolescencia.NO_DETERMINADA,
    ubicacion: EstadoUbicacion.EN_UBICACION,
    responsabilidad: EstadoResponsabilidad.SIN_FUNCIONARIO,
  },
  ubicacionActual: null,
  responsableActual: null,
};

const apiDePrueba: ActivosApi = {
  async profesoresPorIds() { return []; },
  async ubicacionesPorIds() { return []; },
  async bloquearConjunto(): Promise<void> {},
  async resumenPorIds(): Promise<ReadonlyArray<ElementoResumen>> {
    return [elementoResumen];
  },
  async detallesPorIds(): Promise<ReadonlyArray<ElementoDetalle>> {
    return [elementoDetalle];
  },
  async detalle(): Promise<ElementoDetalle> {
    return elementoDetalle;
  },
  async ubicacionVigente() {
    return { id: 'ubicacion-1', nombre: 'Aula de prueba' };
  },
  async buscarPorPlaca(): Promise<ReadonlyArray<ElementoResumen>> {
    return [elementoResumen];
  },
  async cambiarUbicacion(
    _comando: CambioUbicacionCmd,
  ): Promise<ElementoDetalle> {
    return elementoDetalle;
  },
  async cambiarEstadoUbicacion(): Promise<ElementoDetalle> {
    return elementoDetalle;
  },
  async cambiarResponsabilidad(
    _comando: CambioResponsabilidadCmd,
  ): Promise<ElementoDetalle> {
    return elementoDetalle;
  },
  async cambiarVigencia(): Promise<ElementoDetalle> {
    return elementoDetalle;
  },
};

describe('ActivosApi', () => {
  it('expone un token estable y un contrato verificable por tipos', async () => {
    expect(ACTIVOS_API).toBeDefined();
    await expect(apiDePrueba.detalle(elementoResumen.id)).resolves.toEqual(
      elementoDetalle,
    );
  });
});
