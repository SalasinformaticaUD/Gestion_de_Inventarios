import { EstadoResponsabilidad } from './estados';
import { conciliarResponsabilidad } from './conciliar-responsabilidad';

describe('conciliarResponsabilidad', () => {
  const candidato = { profesorResponsableId: 'profesor-1', inventarioProfesorId: 'inventario-1', filaInventarioId: 'fila-1' };
  it('marca sin funcionario cuando falta placa', () => {
    const resultado = conciliarResponsabilidad(null, [candidato]);
    expect(resultado).toEqual({ estado: EstadoResponsabilidad.SIN_FUNCIONARIO, candidatoConfirmado: null, candidatos: [], regla: 'SIN_PLACA' });
  });

  it('marca pendiente sin coincidencias', () => {
    const resultado = conciliarResponsabilidad('AB123', []);
    expect(resultado).toEqual({ estado: EstadoResponsabilidad.PENDIENTE, candidatoConfirmado: null, candidatos: [], regla: 'SIN_COINCIDENCIAS' });
  });

  it('confirma una coincidencia única y conserva su fuente', () => {
    const entrada = { ...candidato };
    const resultado = conciliarResponsabilidad('AB123', [entrada]);
    entrada.profesorResponsableId = 'profesor-alterado';
    expect(resultado).toEqual({ estado: EstadoResponsabilidad.CONFIRMADO, candidatoConfirmado: candidato, candidatos: [candidato], regla: 'COINCIDENCIA_UNICA' });
    expect(Object.isFrozen(resultado.candidatoConfirmado)).toBe(true);
  });

  it('no escoge profesor ante varias coincidencias', () => {
    const candidatos = [candidato, { ...candidato, filaInventarioId: 'fila-2' }];
    const resultado = conciliarResponsabilidad('AB123', candidatos);
    expect(resultado).toEqual({ estado: EstadoResponsabilidad.INCONSISTENCIA, candidatoConfirmado: null, candidatos, regla: 'COINCIDENCIAS_MULTIPLES' });
  });
});
