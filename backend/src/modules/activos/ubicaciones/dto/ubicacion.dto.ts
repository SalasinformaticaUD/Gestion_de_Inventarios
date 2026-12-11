import { BadRequestException } from '@nestjs/common';
import { TipoUbicacion } from '@prisma/client';

export interface CreateUbicacionDto {
  readonly nombre: string;
  readonly tipo: TipoUbicacion;
}

export interface UpdateUbicacionDto {
  readonly nombre?: string;
  readonly tipo?: TipoUbicacion;
}

type RegistroDesconocido = Readonly<Record<string, unknown>>;

function esRegistro(valor: unknown): valor is RegistroDesconocido {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function textoRequerido(valor: unknown, campo: string): string {
  if (typeof valor !== 'string' || valor.trim().length === 0) {
    throw new BadRequestException({ codigo: 'CAMPO_REQUERIDO', campo });
  }
  return valor.trim();
}

function leerTipo(valor: unknown): TipoUbicacion {
  if (typeof valor !== 'string' || !Object.values(TipoUbicacion).includes(valor as TipoUbicacion)) {
    throw new BadRequestException({ codigo: 'CAMPO_INVALIDO', campo: 'tipo' });
  }
  return valor as TipoUbicacion;
}

export function parsearCreateUbicacionDto(entrada: unknown): CreateUbicacionDto {
  if (!esRegistro(entrada)) {
    throw new BadRequestException({ codigo: 'CUERPO_INVALIDO' });
  }
  return Object.freeze({ nombre: textoRequerido(entrada.nombre, 'nombre'), tipo: leerTipo(entrada.tipo) });
}

export function parsearUpdateUbicacionDto(entrada: unknown): UpdateUbicacionDto {
  if (!esRegistro(entrada)) {
    throw new BadRequestException({ codigo: 'CUERPO_INVALIDO' });
  }
  if (entrada.nombre === undefined && entrada.tipo === undefined) {
    throw new BadRequestException({ codigo: 'SIN_CAMBIOS_EDITABLES' });
  }
  if (entrada.nombre !== undefined && (typeof entrada.nombre !== 'string' || entrada.nombre.trim() === '')) {
    throw new BadRequestException({ codigo: 'CAMPO_INVALIDO', campo: 'nombre' });
  }
  return Object.freeze({
    ...(entrada.nombre === undefined ? {} : { nombre: entrada.nombre.trim() }),
    ...(entrada.tipo === undefined ? {} : { tipo: leerTipo(entrada.tipo) }),
  });
}
