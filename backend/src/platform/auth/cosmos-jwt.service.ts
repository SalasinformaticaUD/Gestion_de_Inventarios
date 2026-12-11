import { CosmosEstadoService } from './cosmos-estado.service';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';
import { UsuarioCosmos } from './auth.contract';
import { ambitoBodega } from './autorizacion-cosmos.service';

function strings(value: unknown): string[] { return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : typeof value === 'string' ? value.split(/[ ,]+/).filter(Boolean) : []; }
function record(value: unknown): Record<string, unknown> { return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}; }

@Injectable()
export class CosmosJwtService {
  private readonly jwks?: ReturnType<typeof createRemoteJWKSet>;
  private readonly required: boolean;
  constructor(private readonly config: ConfigService) {
    this.required = config.get<boolean>('COSMOS_AUTH_REQUIRED') === true;
    const url = config.get<string>('COSMOS_JWT_JWKS_URL');
    if (this.required && url && config.get<string>('COSMOS_AUTH_MODE') !== 'ME') this.jwks = createRemoteJWKSet(new URL(url));
  }
  activo(): boolean { return this.required; }
  async verificar(token: string): Promise<UsuarioCosmos> {
    if (this.config.get<string>('COSMOS_AUTH_MODE') === 'ME') return new CosmosEstadoService(this.config).autenticar(token);
    if (!this.jwks) throw new UnauthorizedException({ codigo: 'AUTENTICACION_NO_CONFIGURADA' });
    let usuario: UsuarioCosmos;
    try {
      const { payload } = await jwtVerify(token, this.jwks, { issuer: this.config.get<string>('COSMOS_JWT_ISSUER'), audience: this.config.get<string>('COSMOS_JWT_AUDIENCE') });
      usuario = this.usuario(payload);
    } catch {
      throw new UnauthorizedException({ codigo: 'JWT_INVALIDO' });
    }
    return new CosmosEstadoService(this.config).comprobar(token, usuario);
  }
  private usuario(payload: JWTPayload): UsuarioCosmos {
    if (!payload.sub?.trim()) throw new UnauthorizedException({ codigo: 'JWT_SIN_USUARIO' });
    const cosmos = record(payload.cosmos);
    const ambitos = record(cosmos.ambitos ?? payload.ambitos);
    const permisos = strings(cosmos.permisos ?? payload.permisos ?? payload.scope);
    const roles = strings(cosmos.roles ?? payload.roles);
    return { id: payload.sub, permisos: new Set(permisos), aulas: new Set(strings(ambitos.aulas ?? payload.aulas)), bodegas: new Set([...strings(ambitos.bodegas ?? payload.bodegas), ...ambitoBodega(new Set(permisos))]), administrador: roles.includes('ADMINISTRADOR') || permisos.includes('PERMISOS_ADMINISTRAR') };
  }
}
