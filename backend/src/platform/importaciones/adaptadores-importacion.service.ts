import { Injectable } from '@nestjs/common';
import type { AdaptadorImportacion } from './importaciones.contract';

@Injectable()
export class AdaptadoresImportacionService {
  private readonly adaptadores = new Map<string, AdaptadorImportacion>();
  registrar(adaptador: AdaptadorImportacion): void {
    if (!/^[A-Z][A-Z0-9_]{1,63}$/.test(adaptador.fuente) || !adaptador.version || this.adaptadores.has(adaptador.fuente)) {
      throw new Error('Adaptador de importación inválido o duplicado');
    }
    this.adaptadores.set(adaptador.fuente, adaptador);
  }
  obtener(fuente: string): AdaptadorImportacion | undefined { return this.adaptadores.get(fuente); }
}
