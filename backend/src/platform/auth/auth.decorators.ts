import { SetMetadata, createParamDecorator, ExecutionContext } from '@nestjs/common';
import { PERMISOS_REQUERIDOS, USUARIO_COSMOS, UsuarioCosmos } from './auth.contract';

export const RequierePermisos = (...permisos: string[]) => SetMetadata(PERMISOS_REQUERIDOS, permisos);
export const UsuarioActual = createParamDecorator((_data: unknown, context: ExecutionContext): UsuarioCosmos =>
  context.switchToHttp().getRequest<Record<string, unknown>>()[USUARIO_COSMOS] as UsuarioCosmos,
);
