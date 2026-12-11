import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { AutorizacionCosmosService } from './autorizacion-cosmos.service';
import { CosmosJwtService } from './cosmos-jwt.service';
import { USUARIO_COSMOS, UsuarioCosmos } from './auth.contract';
@Injectable()
export class BodegaAmbitoGuard implements CanActivate {
  constructor(private readonly jwt: CosmosJwtService, private readonly autorizacion: AutorizacionCosmosService) {}
  canActivate(context: ExecutionContext): boolean {
    if (this.jwt.activo()) this.autorizacion.exigirBodega(context.switchToHttp().getRequest<Record<string, unknown>>()[USUARIO_COSMOS] as UsuarioCosmos);
    return true;
  }
}
