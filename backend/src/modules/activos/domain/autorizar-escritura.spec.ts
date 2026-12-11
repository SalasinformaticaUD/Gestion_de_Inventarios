import { cuerpoConActor, exigirAmbitoEscritura } from './autorizar-escritura';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';

const usuario: UsuarioCosmos = {
  id: 'usuario-real', permisos: new Set(), aulas: new Set(['aula-1']),
  bodegas: new Set(), administrador: false,
};

describe('autorización de escrituras del Núcleo', () => {
  it('sustituye el actor enviado por el cliente por el sujeto autenticado', () => {
    expect(cuerpoConActor({ actorId: 'suplantado', texto: 'observación' }, usuario))
      .toMatchObject({ actorId: 'usuario-real', texto: 'observación' });
  });

  it('rechaza el ámbito ajeno y la ubicación indeterminada', () => {
    expect(() => exigirAmbitoEscritura(usuario, 'aula-2')).toThrow();
    expect(() => exigirAmbitoEscritura(usuario, null)).toThrow();
    expect(() => exigirAmbitoEscritura(usuario, 'aula-1')).not.toThrow();
  });
});
