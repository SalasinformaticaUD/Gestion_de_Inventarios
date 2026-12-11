import type { Request } from 'express';
import { USUARIO_COSMOS } from './auth/auth.contract';
import type { UsuarioCosmos } from './auth/auth.contract';

export function contextoLogHttp(request: Request): { usuarioId?: string; modulo: string } {
  const usuario = (request as Request & { [USUARIO_COSMOS]?: UsuarioCosmos })[USUARIO_COSMOS];
  const modulo = request.path.match(/^\/(?:api\/v\d+\/)?([a-z][a-z-]*)/i)?.[1] ?? 'desconocido';
  return { ...(usuario?.id ? { usuarioId: usuario.id } : {}), modulo };
}
