import { EstadoOperativo, EstadoResponsabilidad } from './estados';
import { construirPrevisualizacionHojaVida, ElementoParaHojaVida, evaluarElegibilidadHojaVida } from './hoja-vida';

describe('dominio de hoja de vida', () => {
  const base: ElementoParaHojaVida = {
    elementoId: 'elemento-interno-1',
    nombre: 'Osciloscopio',
    placa: 'LAB-001',
    estadoResponsabilidad: EstadoResponsabilidad.CONFIRMADO,
    profesorResponsableId: 'profesor-1',
    profesorResponsableNombre: 'Ada Lovelace',
    estadoOperativo: EstadoOperativo.FUNCIONANDO,
    ubicacionActual: 'Laboratorio 201',
    referenciaFotografia: 'almacenamiento/grupos/osciloscopio.jpg',
    mantenimientos: [],
  };

  it('declara elegible un elemento que cumple todos los requisitos', () => {
    expect(evaluarElegibilidadHojaVida(base)).toEqual({ elegible: true, causas: [], fotografiaPendiente: false });
  });

  it.each([
    [{ placa: null }, ['SIN_PLACA']],
    [{ estadoResponsabilidad: EstadoResponsabilidad.PENDIENTE }, ['RESPONSABILIDAD_NO_CONFIRMADA']],
    [{ profesorResponsableId: null }, ['RESPONSABILIDAD_NO_CONFIRMADA']],
    [{ profesorResponsableId: '   ' }, ['RESPONSABILIDAD_NO_CONFIRMADA']],
    [{ estadoOperativo: EstadoOperativo.NO_REPARABLE }, ['ELEMENTO_NO_REPARABLE']],
  ] as const)('devuelve la causal explícita de no elegibilidad', (cambios, causas) => {
    expect(evaluarElegibilidadHojaVida({ ...base, ...cambios })).toEqual({ elegible: false, causas, fotografiaPendiente: false });
  });

  it('permite previsualizar sin fotografía y deja el espacio vacío', () => {
    const resultado = construirPrevisualizacionHojaVida({ ...base, referenciaFotografia: null });
    expect(resultado.evaluacion).toEqual({ elegible: true, causas: [], fotografiaPendiente: true });
    expect(resultado.documento?.fotografia).toBe('');
  });

  it('trata una referencia de fotografía vacía como pendiente no bloqueante', () => {
    expect(evaluarElegibilidadHojaVida({ ...base, referenciaFotografia: '   ' })).toEqual({
      elegible: true,
      causas: [],
      fotografiaPendiente: true,
    });
  });

  it('usa ubicación y responsable actuales sin perder mantenimientos anteriores', () => {
    const resultado = construirPrevisualizacionHojaVida({
      ...base,
      ubicacionActual: 'Laboratorio 305',
      profesorResponsableId: 'profesor-2',
      profesorResponsableNombre: 'Grace Hopper',
      mantenimientos: [{
        tipo: 'PREVENTIVO',
        descripcion: 'Limpieza previa al traslado',
        responsable: 'Técnico 1',
        resultado: null,
        realizadoEn: new Date('2026-09-10T14:00:00.000Z'),
      }],
    });

    expect(resultado.documento).toEqual({
      placa: 'LAB-001',
      nombre: 'Osciloscopio',
      ubicacionActual: 'Laboratorio 305',
      profesorResponsable: 'Grace Hopper',
      fotografia: 'almacenamiento/grupos/osciloscopio.jpg',
      mantenimientos: [{
        tipo: 'PREVENTIVO',
        descripcion: 'Limpieza previa al traslado',
        responsable: 'Técnico 1',
        resultado: '',
        realizadoEn: '2026-09-10T14:00:00.000Z',
      }],
    });
    expect(JSON.stringify(resultado.documento)).not.toContain('elemento-interno-1');
  });

  it('no construye documento para un elemento no elegible', () => {
    expect(construirPrevisualizacionHojaVida({ ...base, placa: null }).documento).toBeNull();
  });
});
