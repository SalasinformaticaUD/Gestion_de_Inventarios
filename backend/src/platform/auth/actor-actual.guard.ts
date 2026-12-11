import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { CosmosJwtService } from './cosmos-jwt.service';
import { USUARIO_COSMOS, UsuarioCosmos } from './auth.contract';
@Injectable()
export class ActorActualGuard implements CanActivate {
  constructor(private readonly jwt: CosmosJwtService) {}
  canActivate(context: ExecutionContext): boolean {
    if (!this.jwt.activo()) return true;
    const request = context.switchToHttp().getRequest<{ body?: { actorId?: unknown }; [USUARIO_COSMOS]?: UsuarioCosmos }>();
    const actorId = request.body?.actorId;
    const usuario = request[USUARIO_COSMOS];
    if (typeof actorId === 'string' && actorId !== usuario?.id) throw new ForbiddenException({ codigo: 'ACTOR_NO_COINCIDE' });
    return true;
  }
}
