import { BadRequestException } from '@nestjs/common';

export interface CreateProfesorResponsableDto { readonly nombre: string }
export interface UpdateProfesorResponsableDto { readonly nombre: string }

function texto(valor: unknown): string {
  if (typeof valor !== 'string' || valor.trim().length === 0) {
    throw new BadRequestException({ codigo: 'CAMPO_REQUERIDO', campo: 'nombre' });
  }
  return valor.trim();
}

function esRegistro(valor: unknown): valor is Readonly<Record<string, unknown>> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

export function parsearProfesorResponsable(entrada: unknown): CreateProfesorResponsableDto {
  if (!esRegistro(entrada)) throw new BadRequestException({ codigo: 'CUERPO_INVALIDO' });
  return Object.freeze({ nombre: texto(entrada.nombre) });
}

export const parsearActualizacionProfesorResponsable = parsearProfesorResponsable;
