import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface ConsultaAsignacionesCosmos {
  readonly aulas?: readonly string[];
  readonly bodegas?: readonly string[];
}

/** Cliente de solo lectura: Cosmos mantiene usuarios y asignaciones, Inventarios no los replica. */
@Injectable()
export class CosmosAsignacionesService {
  private readonly logger = new Logger(CosmosAsignacionesService.name);
  constructor(private readonly config: ConfigService) {}

  async usuariosAsignados(consulta: ConsultaAsignacionesCosmos): Promise<ReadonlyArray<string>> {
    const url = this.config.get<string>('COSMOS_ASSIGNMENTS_URL');
    if (!url) return [];
    try {
      const respuesta = await fetch(url, {
        method: 'POST', headers: {
          'content-type': 'application/json',
          ...(this.config.get<string>('COSMOS_ASSIGNMENTS_TOKEN') ? { authorization: `Bearer ${this.config.get<string>('COSMOS_ASSIGNMENTS_TOKEN')}` } : {}),
        }, body: JSON.stringify({ aulas: [...(consulta.aulas ?? [])], bodegas: [...(consulta.bodegas ?? [])] }),
      });
      if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
      const cuerpo: unknown = await respuesta.json();
      const usuarios = cuerpo !== null && typeof cuerpo === 'object' && Array.isArray((cuerpo as { usuarios?: unknown }).usuarios)
        ? (cuerpo as { usuarios: unknown[] }).usuarios : [];
      return [...new Set(usuarios.filter((usuario): usuario is string => typeof usuario === 'string' && usuario.trim().length > 0))];
    } catch (error) {
      this.logger.warn(`No fue posible resolver asignaciones de Cosmos: ${error instanceof Error ? error.message : 'error desconocido'}`);
      return [];
    }
  }
}
