import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { CosmosJwtService } from './cosmos-jwt.service';
import { PERMISOS_REQUERIDOS, USUARIO_COSMOS, UsuarioCosmos } from './auth.contract';

@Injectable()
export class PermisosGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly jwt: CosmosJwtService) {}
  canActivate(context: ExecutionContext): boolean {
    if (!this.jwt.activo()) return true;
    const permisos = this.reflector.getAllAndOverride<string[]>(PERMISOS_REQUERIDOS, [context.getHandler(), context.getClass()]) ?? [];
    const usuario = context.switchToHttp().getRequest<Record<string, unknown>>()[USUARIO_COSMOS] as UsuarioCosmos | undefined;
    if (!usuario || (!usuario.administrador && permisos.some((permiso) => !usuario.permisos.has(permiso)))) {
      throw new ForbiddenException({ codigo: 'PERMISO_INSUFICIENTE', permisos });
    }
    return true;
  }
}
