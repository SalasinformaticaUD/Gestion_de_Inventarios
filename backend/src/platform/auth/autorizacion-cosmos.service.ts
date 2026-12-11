import { ForbiddenException, Injectable } from '@nestjs/common';
import { UsuarioCosmos } from './auth.contract';

export function ambitoBodega(permisos: ReadonlySet<string>): string[] {
  return ['BODEGA_CONSULTAR', 'BODEGA_INGRESAR', 'BODEGA_ENTREGAR', 'BODEGA_AJUSTAR'].some(permiso => permisos.has(permiso))
    ? ['BODEGA'] : [];
}

@Injectable()
export class AutorizacionCosmosService {
  exigirActor(usuario: UsuarioCosmos | undefined, actorId: string): void {
    if (!usuario) return;
    if (usuario.id !== actorId) throw new ForbiddenException({ codigo: 'ACTOR_NO_COINCIDE' });
  }
  exigirAulas(usuario: UsuarioCosmos | undefined, aulas: readonly string[]): void {
    if (!usuario || usuario.administrador) return;
    const noAutorizadas = aulas.filter((aula) => !usuario.aulas.has('*') && !usuario.aulas.has(aula));
    if (noAutorizadas.length) throw new ForbiddenException({ codigo: 'AMBITO_AULA_INSUFICIENTE', aulas: noAutorizadas });
  }
  exigirBodega(usuario: UsuarioCosmos | undefined, bodega = 'BODEGA'): void {
    if (!usuario || usuario.administrador) return;
    if (!usuario.bodegas.has('*') && !usuario.bodegas.has(bodega)) throw new ForbiddenException({ codigo: 'AMBITO_BODEGA_INSUFICIENTE', bodega });
  }
}
