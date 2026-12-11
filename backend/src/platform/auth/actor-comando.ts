import { BadRequestException } from '@nestjs/common';
import type { UsuarioCosmos } from './auth.contract';
/** Identidad del comando: con Cosmos, el actor procede exclusivamente del JWT. */
export function cuerpoConActor(cuerpo: unknown, usuario?: UsuarioCosmos): Record<string, unknown> {
  if (typeof cuerpo !== 'object' || cuerpo === null || Array.isArray(cuerpo)) throw new BadRequestException({ codigo: 'CUERPO_INVALIDO' });
  return { ...cuerpo, ...(usuario ? { actorId: usuario.id } : {}) };
}
export function actorOpcional(cuerpo: unknown, usuario?: UsuarioCosmos): string | undefined {
  if (usuario) return usuario.id;
  if (cuerpo && typeof cuerpo === 'object' && 'actorId' in cuerpo && typeof cuerpo.actorId === 'string' && cuerpo.actorId.trim()) return cuerpo.actorId.trim();
  return undefined;
}
