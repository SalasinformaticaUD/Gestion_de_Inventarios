import { BadRequestException } from '@nestjs/common';

export interface PaginaConsulta {
  readonly pagina: number;
  readonly tamano: number;
}

export interface PaginaResultado<T> extends PaginaConsulta {
  readonly items: ReadonlyArray<T>;
  readonly total: number;
}

export function enteroPositivo(valor: unknown, campo: string, predeterminado: number): number {
  if (valor === undefined) return predeterminado;
  if (typeof valor !== 'string' || !/^\d+$/.test(valor)) {
    throw new BadRequestException({ codigo: 'CAMPO_INVALIDO', campo });
  }
  const numero = Number(valor);
  if (!Number.isSafeInteger(numero) || numero < 1 || (campo === 'tamano' && numero > 100)) {
    throw new BadRequestException({ codigo: 'CAMPO_INVALIDO', campo });
  }
  return numero;
}
