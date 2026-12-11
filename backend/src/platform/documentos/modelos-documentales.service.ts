import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import type { UsuarioCosmos } from '../auth/auth.contract';
export interface CapturaDocumental {
  datos: Record<string, unknown>;
  elementosIncluidos: string[];
  aulas: string[];
  global: boolean;
  filtros: Record<string, unknown>;
  imagenes?: Record<string, string>;
}
export interface ModeloDocumental {
  tipo: string;
  permiso: string;
  camposRequeridos: string[];
  capturar(entrada: unknown, usuario: UsuarioCosmos): Promise<CapturaDocumental>;
}
@Injectable()
export class ModelosDocumentalesService {
  private readonly modelos = new Map<string, ModeloDocumental>();
  registrar(modelo: ModeloDocumental): void {
    if (this.modelos.has(modelo.tipo)) throw new Error('MODELO_DOCUMENTAL_DUPLICADO');
    this.modelos.set(modelo.tipo, modelo);
  }
  disponibles(usuario: UsuarioCosmos) { return [...this.modelos.values()].filter(m => usuario.administrador || usuario.permisos.has(m.permiso)).map(m => m.tipo); }
  obtener(tipo: string, usuario: UsuarioCosmos): ModeloDocumental {
    const modelo = this.modelos.get(tipo);
    if (!modelo) throw new BadRequestException({ codigo: 'MODELO_DOCUMENTAL_NO_DISPONIBLE' });
    if (!usuario.administrador && !usuario.permisos.has(modelo.permiso)) throw new ForbiddenException({ codigo: 'PERMISO_DOCUMENTO_INSUFICIENTE' });
    return modelo;
  }
}

