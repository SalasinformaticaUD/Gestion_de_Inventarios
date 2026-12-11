import { ForbiddenException } from '@nestjs/common';
import { AutorizacionCosmosService } from './autorizacion-cosmos.service';
import type { UsuarioCosmos } from './auth.contract';

const usuario: UsuarioCosmos = { id: 'u1', permisos: new Set(['MOVIMIENTO_INICIAR']), aulas: new Set(['aula-1']), bodegas: new Set(['BODEGA']), administrador: false };
describe('AutorizacionCosmosService', () => {
  const service = new AutorizacionCosmosService();
  it('rechaza la suplantación del actor autenticado', () => expect(() => service.exigirActor(usuario, 'u2')).toThrow(ForbiddenException));
  it('exige los ámbitos de todas las aulas involucradas', () => {
    expect(() => service.exigirAulas(usuario, ['aula-1'])).not.toThrow();
    expect(() => service.exigirAulas(usuario, ['aula-2'])).toThrow(ForbiddenException);
  });
  it('acepta el ámbito de bodega y rechaza uno ajeno', () => {
    expect(() => service.exigirBodega(usuario)).not.toThrow();
    expect(() => service.exigirBodega({ ...usuario, bodegas: new Set() })).toThrow(ForbiddenException);
  });
});
