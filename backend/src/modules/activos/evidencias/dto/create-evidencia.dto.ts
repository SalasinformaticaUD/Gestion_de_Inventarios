import { BadRequestException } from '@nestjs/common';

export interface CreateEvidenciaDto {
  readonly referenciaAlmacenamiento: string;
  readonly nombre: string;
  readonly mime: string;
  readonly procesoOrigenId?: string;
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

export function parsearCreateEvidenciaDto(entrada: unknown): CreateEvidenciaDto {
  if (!esRegistro(entrada)) {
    throw new BadRequestException({ codigo: 'CUERPO_INVALIDO' });
  }

  if (entrada.procesoOrigenId !== undefined && typeof entrada.procesoOrigenId !== 'string') {
    throw new BadRequestException({ codigo: 'CAMPO_INVALIDO', campo: 'procesoOrigenId' });
  }

  return Object.freeze({
    referenciaAlmacenamiento: textoRequerido(entrada.referenciaAlmacenamiento, 'referenciaAlmacenamiento'),
    nombre: textoRequerido(entrada.nombre, 'nombre'),
    mime: textoRequerido(entrada.mime, 'mime'),
    ...(entrada.procesoOrigenId === undefined
      ? {}
      : { procesoOrigenId: entrada.procesoOrigenId.trim() || undefined }),
    actorId: textoRequerido(entrada.actorId, 'actorId'),
  });
}
