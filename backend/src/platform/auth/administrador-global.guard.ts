import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { CosmosJwtService } from './cosmos-jwt.service';
import { USUARIO_COSMOS } from './auth.contract';
import type { UsuarioCosmos } from './auth.contract';

@Injectable()
export class AdministradorGlobalGuard implements CanActivate {
  constructor(private readonly jwt: CosmosJwtService) {}

  canActivate(context: ExecutionContext): boolean {
    if (!this.jwt.activo()) return true;
    const usuario = context.switchToHttp().getRequest<Record<string, unknown>>()[USUARIO_COSMOS] as UsuarioCosmos | undefined;
    if (!usuario?.administrador) throw new ForbiddenException({ codigo: 'AMBITO_GLOBAL_REQUERIDO' });
    return true;
  }
}
