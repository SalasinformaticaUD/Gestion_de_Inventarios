import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { EstadoObsolescencia, EstadoOperativo } from '../../domain/estados';

export interface UpdateElementoDto {
  readonly nombre?: string;
  readonly placa?: string | null;
  readonly estadoOperativo?: EstadoOperativo;
  readonly estadoObsolescencia?: EstadoObsolescencia;
  readonly atributosTecnicos?: Prisma.InputJsonObject;
  readonly actorId: string;
}

type RegistroDesconocido = Readonly<Record<string, unknown>>;

function esRegistro(valor: unknown): valor is RegistroDesconocido {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function esValorEnum<T extends Record<string, string>>(
  enumeracion: T,
  valor: unknown,
): valor is T[keyof T] {
  return typeof valor === 'string' && Object.values(enumeracion).includes(valor);
}

function textoRequerido(valor: unknown, campo: string): string {
  if (typeof valor !== 'string' || valor.trim().length === 0) {
    throw new BadRequestException({ codigo: 'CAMPO_REQUERIDO', campo });
  }

  return valor.trim();
}

function esAtributosTecnicos(valor: unknown): valor is Prisma.InputJsonObject {
  return esRegistro(valor);
}

export function parsearUpdateElementoDto(entrada: unknown): UpdateElementoDto {
  if (!esRegistro(entrada)) {
    throw new BadRequestException({ codigo: 'CUERPO_INVALIDO' });
  }

  const camposEditables = ['nombre', 'placa', 'estadoOperativo', 'estadoObsolescencia', 'atributosTecnicos'];
  const tieneCambios = camposEditables.some((campo) => Object.hasOwn(entrada, campo));
  if (!tieneCambios) {
    throw new BadRequestException({ codigo: 'SIN_CAMBIOS_EDITABLES' });
  }

  if (entrada.nombre !== undefined && (typeof entrada.nombre !== 'string' || entrada.nombre.trim() === '')) {
    throw new BadRequestException({ codigo: 'CAMPO_INVALIDO', campo: 'nombre' });
  }
  if (entrada.placa !== undefined && entrada.placa !== null && typeof entrada.placa !== 'string') {
    throw new BadRequestException({ codigo: 'CAMPO_INVALIDO', campo: 'placa' });
  }
  if (entrada.estadoOperativo !== undefined && !esValorEnum(EstadoOperativo, entrada.estadoOperativo)) {
    throw new BadRequestException({ codigo: 'CAMPO_INVALIDO', campo: 'estadoOperativo' });
  }
  if (
    entrada.estadoObsolescencia !== undefined &&
    !esValorEnum(EstadoObsolescencia, entrada.estadoObsolescencia)
  ) {
    throw new BadRequestException({ codigo: 'CAMPO_INVALIDO', campo: 'estadoObsolescencia' });
  }
  if (entrada.atributosTecnicos !== undefined && !esAtributosTecnicos(entrada.atributosTecnicos)) {
    throw new BadRequestException({ codigo: 'CAMPO_INVALIDO', campo: 'atributosTecnicos' });
  }

  return Object.freeze({
    ...(entrada.nombre === undefined ? {} : { nombre: entrada.nombre.trim() }),
    ...(Object.hasOwn(entrada, 'placa') ? { placa: entrada.placa as string | null } : {}),
    ...(entrada.estadoOperativo === undefined
      ? {}
      : { estadoOperativo: entrada.estadoOperativo }),
    ...(entrada.estadoObsolescencia === undefined
      ? {}
      : { estadoObsolescencia: entrada.estadoObsolescencia }),
    ...(entrada.atributosTecnicos === undefined
      ? {}
      : { atributosTecnicos: entrada.atributosTecnicos }),
    actorId: textoRequerido(entrada.actorId, 'actorId'),
  });
}
