import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { CosmosJwtService } from './cosmos-jwt.service';
import { USUARIO_COSMOS } from './auth.contract';

@Injectable()
export class CosmosJwtGuard implements CanActivate {
  constructor(private readonly jwt: CosmosJwtService) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (!this.jwt.activo()) return true;
    const request = context.switchToHttp().getRequest<{ headers: Record<string, string | undefined>; [USUARIO_COSMOS]?: unknown }>();
    const value = request.headers.authorization;
    if (typeof value !== 'string' || !/^Bearer \S+$/.test(value)) throw new UnauthorizedException({ codigo: 'TOKEN_REQUERIDO' });
    request[USUARIO_COSMOS] = await this.jwt.verificar(value.slice(7));
    return true;
  }
}
