import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

export interface CreateElementoDto {
  readonly nombre: string;
  readonly ubicacionId: string;
  readonly placa?: string | null;
  readonly atributosTecnicos?: Prisma.InputJsonObject;
  /** Debe provenir del usuario autenticado cuando Plataforma entregue autenticación. */
  readonly actorId: string;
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

function normalizarValorJson(valor: unknown, campo: string): Prisma.InputJsonValue {
  if (typeof valor === 'string' || typeof valor === 'boolean') {
    return valor;
  }
  if (typeof valor === 'number' && Number.isFinite(valor)) {
    return valor;
  }
  if (Array.isArray(valor)) {
    return valor.map((item) => normalizarValorJson(item, campo));
  }
  if (esRegistro(valor)) {
    return normalizarAtributosTecnicos(valor, campo);
  }
  throw new BadRequestException({ codigo: 'CAMPO_INVALIDO', campo });
}

function normalizarAtributosTecnicos(
  valor: RegistroDesconocido,
  campo: string,
): Prisma.InputJsonObject {
  return Object.fromEntries(
    Object.entries(valor).map(([clave, dato]) => [clave, normalizarValorJson(dato, campo)]),
  );
}

export function parsearCreateElementoDto(entrada: unknown): CreateElementoDto {
  if (!esRegistro(entrada)) {
    throw new BadRequestException({ codigo: 'CUERPO_INVALIDO' });
  }

  const placa = entrada.placa;
  if (placa !== undefined && placa !== null && typeof placa !== 'string') {
    throw new BadRequestException({ codigo: 'CAMPO_INVALIDO', campo: 'placa' });
  }
  if (Object.hasOwn(entrada, 'estadoUbicacion')) {
    throw new BadRequestException({ codigo: 'ESTADO_UBICACION_NO_PERMITIDO_EN_ALTA_MANUAL' });
  }
  const atributosTecnicos = entrada.atributosTecnicos;
  if (atributosTecnicos !== undefined && !esRegistro(atributosTecnicos)) {
    throw new BadRequestException({ codigo: 'CAMPO_INVALIDO', campo: 'atributosTecnicos' });
  }

  return Object.freeze({
    nombre: textoRequerido(entrada.nombre, 'nombre'),
    ubicacionId: textoRequerido(entrada.ubicacionId, 'ubicacionId'),
    placa,
    ...(atributosTecnicos === undefined
      ? {}
      : { atributosTecnicos: normalizarAtributosTecnicos(atributosTecnicos, 'atributosTecnicos') }),
    actorId: textoRequerido(entrada.actorId, 'actorId'),
  });
}
