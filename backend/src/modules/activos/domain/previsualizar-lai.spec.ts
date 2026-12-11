import { EstadoResponsabilidad } from './estados';
import { construirPrevisualizacionLai, ElementoParaLai } from './previsualizar-lai';

describe('construirPrevisualizacionLai', () => {
  const fechaCorte = new Date('2026-10-20T12:00:00.000Z');

  function elemento(cambios: Partial<ElementoParaLai> = {}): ElementoParaLai {
    return {
      idInterno: 'interno-secreto',
      nombreOperativo: 'Computador de laboratorio',
      placa: 'AB-123',
      activoDesde: new Date('2026-01-01T00:00:00.000Z'),
      activoHasta: null,
      ubicaciones: [{ aulaId: 'aula-1', vigenteDesde: new Date('2026-01-01T00:00:00.000Z'), vigenteHasta: null }],
      estadoResponsabilidad: EstadoResponsabilidad.CONFIRMADO,
      profesorResponsable: 'Ada Lovelace',
      descripcionOficialConfirmada: 'Equipo oficial de cómputo',
      ...cambios,
    };
  }

  it('incluye los activos del aula con profesores distintos y usa la descripción oficial confirmada', () => {
    const resultado = construirPrevisualizacionLai('aula-1', fechaCorte, [
      elemento(),
      elemento({ idInterno: 'otro-id', placa: 'CD-456', profesorResponsable: 'Grace Hopper' }),
    ]);

    expect(resultado.filas).toHaveLength(2);
    expect(resultado.filas.map((fila) => fila.profesorResponsable.valor)).toEqual(['Ada Lovelace', 'Grace Hopper']);
    expect(resultado.filas[0]?.descripcion).toEqual({ valor: 'Equipo oficial de cómputo', fuente: 'INVENTARIO_OFICIAL' });
  });

  it('incluye elementos sin placa o responsable y deja vacíos los datos no disponibles', () => {
    const resultado = construirPrevisualizacionLai('aula-1', fechaCorte, [
      elemento({ placa: null, estadoResponsabilidad: EstadoResponsabilidad.SIN_FUNCIONARIO, profesorResponsable: null, descripcionOficialConfirmada: null }),
      elemento({ idInterno: 'pendiente', placa: 'EF-789', estadoResponsabilidad: EstadoResponsabilidad.PENDIENTE, profesorResponsable: null }),
      elemento({ idInterno: 'inconsistente', placa: 'GH-012', estadoResponsabilidad: EstadoResponsabilidad.INCONSISTENCIA, profesorResponsable: null }),
    ]);

    expect(resultado.filas).toHaveLength(3);
    expect(resultado.filas[0]?.placa.valor).toBe('');
    expect(resultado.filas[0]?.profesorResponsable).toEqual({ valor: '', fuente: 'NO_DISPONIBLE' });
    expect(resultado.advertencias.map((advertencia) => advertencia.codigo)).toEqual([
      'SIN_PLACA', 'RESPONSABILIDAD_NO_CONFIRMADA', 'RESPONSABILIDAD_NO_CONFIRMADA', 'RESPONSABILIDAD_NO_CONFIRMADA',
    ]);
  });

  it('usa la ubicación física vigente en la fecha de corte', () => {
    const trasladado = elemento({
      ubicaciones: [
        { aulaId: 'aula-1', vigenteDesde: new Date('2026-01-01T00:00:00.000Z'), vigenteHasta: new Date('2026-10-10T00:00:00.000Z') },
        { aulaId: 'aula-2', vigenteDesde: new Date('2026-10-10T00:00:00.000Z'), vigenteHasta: null },
      ],
    });

    const inactivo = elemento({ idInterno: 'inactivo', activoHasta: new Date('2026-09-01T00:00:00.000Z') });
    expect(construirPrevisualizacionLai('aula-1', fechaCorte, [trasladado, inactivo]).filas).toHaveLength(0);
    expect(construirPrevisualizacionLai('aula-2', fechaCorte, [trasladado, inactivo]).filas).toHaveLength(1);
  });

  it('detecta placas repetidas sin bloquear el lote', () => {
    const resultado = construirPrevisualizacionLai('aula-1', fechaCorte, [
      elemento(),
      elemento({ idInterno: 'duplicado', placa: 'a b.1_2-3' }),
    ]);

    expect(resultado.filas).toHaveLength(2);
    expect(resultado.advertencias).toContainEqual({ codigo: 'PLACA_REPETIDA', filas: [1, 2], placaNormalizada: 'AB123' });
  });

  it('deja vacía la descripción de una placa confirmada sin fuente oficial y avisa', () => {
    const resultado = construirPrevisualizacionLai('aula-1', fechaCorte, [
      elemento({ descripcionOficialConfirmada: null }),
    ]);
    expect(resultado.filas[0]?.descripcion).toEqual({ valor: '', fuente: 'NO_DISPONIBLE' });
    expect(resultado.advertencias).toContainEqual({
      codigo: 'DESCRIPCION_OFICIAL_NO_DISPONIBLE', filas: [1], placaNormalizada: 'AB123',
    });
  });

  it('no expone el identificador interno en el DTO documental', () => {
    const resultado = construirPrevisualizacionLai('aula-1', fechaCorte, [elemento()]);
    expect(JSON.stringify(resultado)).not.toContain('interno-secreto');
  });
});
