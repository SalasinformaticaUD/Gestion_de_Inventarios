import { ForbiddenException } from '@nestjs/common';
import { AutorizacionCosmosService } from '../../../platform/auth/autorizacion-cosmos.service';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';

const autorizacion = new AutorizacionCosmosService();

export { cuerpoConActor } from '../../../platform/auth/actor-comando';

/** Se invoca después del bloqueo y de leer la ubicación vigente en la misma transacción. */
export function exigirAmbitoEscritura(usuario: UsuarioCosmos | undefined, ubicacionId: string | null): void {
  if (!usuario || usuario.administrador || usuario.aulas.has('*')) return;
  if (ubicacionId === null) throw new ForbiddenException({ codigo: 'AMBITO_AULA_INDETERMINADO' });
  autorizacion.exigirAulas(usuario, [ubicacionId]);
}
