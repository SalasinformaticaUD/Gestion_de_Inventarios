import { ForbiddenException, Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { UsuarioCosmos } from './auth.contract';
import { ambitoBodega } from './autorizacion-cosmos.service';

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
type AulaCosmos = { id: string; responsable: { id: string } | null };
type PerfilCosmos = { id: string; permisos: string[]; roles: string[] };

function esPerfil(valor: unknown): valor is PerfilCosmos {
  if (!valor || typeof valor !== 'object') return false;
  const perfil = valor as Partial<PerfilCosmos>;
  return typeof perfil.id === 'string' && !!perfil.id.trim() &&
    Array.isArray(perfil.permisos) && perfil.permisos.every(p => typeof p === 'string') &&
    Array.isArray(perfil.roles) && perfil.roles.every(r => typeof r === 'string');
}

function esAulaCosmos(valor: unknown): valor is AulaCosmos {
  if (!valor || typeof valor !== 'object') return false;
  const aula = valor as Partial<AulaCosmos>;
  return typeof aula.id === 'string' && uuid.test(aula.id) &&
    (aula.responsable === null || (typeof aula.responsable?.id === 'string' && aula.responsable.id.trim().length > 0));
}

/** Contrato real de Software Monitorias: GET /auth/me reconsulta estado ACTIVA y permisos. */
@Injectable()
export class CosmosEstadoService {
  constructor(private readonly config: ConfigService) {}

  private pedir(url: string, token: string): Promise<Response> {
    return fetch(url, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(5000), redirect: 'error' });
  }

  private async consultar(token: string): Promise<{ id: string; permisos: string[]; roles: string[] }> {
    const url = this.config.get<string>('COSMOS_AUTH_ME_URL');
    if (!url) throw new ServiceUnavailableException({ codigo: 'COSMOS_ESTADO_NO_CONFIGURADO' }); // Compatibilidad JWKS; no acredita usuario activo sin configurar este contrato.
    let respuesta: Response;
    try { respuesta = await this.pedir(url, token); }
    catch { throw new ServiceUnavailableException({ codigo: 'COSMOS_ESTADO_NO_DISPONIBLE' }); }
    if ([401,403].includes(respuesta.status)) throw new UnauthorizedException({ codigo: 'COSMOS_ACCESO_REVOCADO' });
    if (!respuesta.ok) throw new ServiceUnavailableException({ codigo: 'COSMOS_ESTADO_NO_DISPONIBLE' });
    let cuerpo: unknown;
    try { cuerpo = await respuesta.json(); } catch { throw new ServiceUnavailableException({ codigo: 'COSMOS_RESPUESTA_INVALIDA' }); }
    if (!esPerfil(cuerpo)) throw new UnauthorizedException({ codigo: 'COSMOS_RESPUESTA_INVALIDA' });
    return cuerpo;
  }

  private async aulasResponsable(token: string, usuarioId: string): Promise<Set<string>> {
    const urlMe = this.config.get<string>('COSMOS_AUTH_ME_URL');
    if (!urlMe) throw new ServiceUnavailableException({ codigo: 'COSMOS_ESTADO_NO_CONFIGURADO' });
    const url = new URL(urlMe);
    if (!/\/auth\/me\/?$/.test(url.pathname)) {
      throw new ServiceUnavailableException({ codigo: 'COSMOS_AULAS_NO_CONFIGURADAS' });
    }
    url.pathname = url.pathname.replace(/\/auth\/me\/?$/, '/aulas');
    let respuesta: Response;
    try { respuesta = await this.pedir(url.toString(), token); }
    catch { throw new ServiceUnavailableException({ codigo: 'COSMOS_AULAS_NO_DISPONIBLES' }); }
    if (respuesta.status === 401) throw new UnauthorizedException({ codigo: 'COSMOS_ACCESO_REVOCADO' });
    if (respuesta.status === 403) return new Set();
    if (!respuesta.ok) throw new ServiceUnavailableException({ codigo: 'COSMOS_AULAS_NO_DISPONIBLES' });
    let aulas: unknown;
    try { aulas = await respuesta.json(); }
    catch { throw new ServiceUnavailableException({ codigo: 'COSMOS_AULAS_RESPUESTA_INVALIDA' }); }
    if (!Array.isArray(aulas) || !aulas.every(esAulaCosmos)) {
      throw new ServiceUnavailableException({ codigo: 'COSMOS_AULAS_RESPUESTA_INVALIDA' });
    }
    if (new Set(aulas.map(aula => aula.id.toLowerCase())).size !== aulas.length) {
      throw new ServiceUnavailableException({ codigo: 'COSMOS_AULAS_RESPUESTA_INVALIDA' });
    }
    return this.traducirAulas(aulas.filter(aula => aula.responsable?.id === usuarioId).map(aula => aula.id));
  }

  private traducirAulas(aulas: string[]): Set<string> {
    const mapa = this.config.get<Record<string, string> | null>('COSMOS_AULAS_MAP');
    const ids = new Set<string>();
    for (const aula of aulas) {
      const cosmosId = aula.toLowerCase();
      const inventariosId = mapa == null ? cosmosId : mapa[cosmosId];
      if (inventariosId) ids.add(inventariosId);
    }
    return ids;
  }

  async consultarAutor(autorId: string): Promise<UsuarioCosmos> {
    const url = this.config.get<string>('COSMOS_AUTH_ME_URL');
    const token = this.config.get<string>('COSMOS_INVENTARIOS_SERVICE_TOKEN')?.trim();
    if (!url || !token) throw new ServiceUnavailableException({ codigo: 'COSMOS_JOBS_NO_CONFIGURADO' });
    if (!uuid.test(autorId)) throw new ForbiddenException({ codigo: 'COSMOS_AUTOR_NO_AUTORIZADO' });
    const destino = new URL(url);
    if (!/\/auth\/me\/?$/.test(destino.pathname)) throw new ServiceUnavailableException({ codigo: 'COSMOS_JOBS_NO_CONFIGURADO' });
    destino.pathname = destino.pathname.replace(/\/auth\/me\/?$/, `/integraciones/inventarios/usuarios/${autorId}/autorizacion`);
    let respuesta: Response;
    try { respuesta = await this.pedir(destino.toString(), token); }
    catch { throw new ServiceUnavailableException({ codigo: 'COSMOS_JOBS_NO_DISPONIBLE' }); }
    if (respuesta.status === 403) throw new ForbiddenException({ codigo: 'COSMOS_AUTOR_NO_AUTORIZADO' });
    if (!respuesta.ok) throw new ServiceUnavailableException({ codigo: 'COSMOS_JOBS_NO_DISPONIBLE' });
    let cuerpo: unknown;
    try { cuerpo = await respuesta.json(); }
    catch { throw new ServiceUnavailableException({ codigo: 'COSMOS_JOBS_RESPUESTA_INVALIDA' }); }
    if (!esPerfil(cuerpo) || cuerpo.id.toLowerCase() !== autorId.toLowerCase() || !('aulas' in cuerpo) ||
        !Array.isArray(cuerpo.aulas) || !cuerpo.aulas.every(a => typeof a === 'string' && uuid.test(a))) {
      throw new ServiceUnavailableException({ codigo: 'COSMOS_JOBS_RESPUESTA_INVALIDA' });
    }
    return this.perfil(cuerpo, this.traducirAulas(cuerpo.aulas as string[]));
  }

  private perfil(actual: PerfilCosmos, aulas: Set<string>): UsuarioCosmos {
    const permisos = new Set(actual.permisos);
    const administrador = actual.roles.includes('ADMINISTRADOR') || permisos.has('PERMISOS_ADMINISTRAR');
    return { id: actual.id, permisos, administrador, aulas, bodegas: new Set(ambitoBodega(permisos)) };
  }

  async autenticar(token: string): Promise<UsuarioCosmos> {
    const actual = await this.consultar(token);
    const perfil = this.perfil(actual, new Set());
    if (perfil.administrador) return perfil;
    return { ...perfil, aulas: await this.aulasResponsable(token, actual.id) };
  }
  async comprobar(token: string, usuario: UsuarioCosmos): Promise<UsuarioCosmos> {
    if (!this.config.get<string>('COSMOS_AUTH_ME_URL')) return usuario;
    const actual = await this.consultar(token);
    if (actual.id !== usuario.id) throw new UnauthorizedException({ codigo: 'COSMOS_IDENTIDAD_DISCORDANTE' });
    const permisos = new Set([...usuario.permisos].filter(p => actual.permisos.includes(p)));
    const bodegas = new Set([...usuario.bodegas].filter(bodega => bodega !== 'BODEGA' && bodega !== '*'));
    for (const bodega of ambitoBodega(permisos)) bodegas.add(bodega);
    return { ...usuario, permisos, bodegas, administrador: usuario.administrador && (actual.roles.includes('ADMINISTRADOR') || permisos.has('PERMISOS_ADMINISTRAR')) };
  }
}
