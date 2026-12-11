import { BadRequestException } from '@nestjs/common';
import {
  EstadoAdministrativo,
  EstadoObsolescencia,
  EstadoOperativo,
  EstadoResponsabilidad,
  EstadoUbicacion,
} from '../../domain/estados';

export interface CreateVerificacionDto {
  readonly ubicacionObservadaId: string;
  readonly estadoAdministrativo: EstadoAdministrativo;
  readonly estadoOperativo: EstadoOperativo;
  readonly estadoObsolescencia: EstadoObsolescencia;
  readonly estadoUbicacion: EstadoUbicacion;
  readonly estadoResponsabilidad: EstadoResponsabilidad;
  readonly observacion?: string;
  readonly evidenciaIds: ReadonlyArray<string>;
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

function leerEstado<T extends Record<string, string>>(
  enumeracion: T,
  valor: unknown,
  campo: string,
): T[keyof T] {
  if (typeof valor !== 'string' || !Object.values(enumeracion).includes(valor)) {
    throw new BadRequestException({ codigo: 'CAMPO_INVALIDO', campo });
  }

  return valor as T[keyof T];
}

function leerEvidencias(valor: unknown): ReadonlyArray<string> {
  if (valor === undefined) {
    return Object.freeze([]);
  }
  if (!Array.isArray(valor) || valor.some((id) => typeof id !== 'string' || id.trim() === '')) {
    throw new BadRequestException({ codigo: 'CAMPO_INVALIDO', campo: 'evidenciaIds' });
  }

  const ids = valor.map((id) => id.trim());
  if (new Set(ids).size !== ids.length) {
    throw new BadRequestException({ codigo: 'EVIDENCIAS_DUPLICADAS' });
  }
  return Object.freeze(ids);
}

export function parsearCreateVerificacionDto(entrada: unknown): CreateVerificacionDto {
  if (!esRegistro(entrada)) {
    throw new BadRequestException({ codigo: 'CUERPO_INVALIDO' });
  }

  if (['fechaAntecedente', 'fechaEfectiva', 'verificadaEn', 'revisorHistorico'].some(k => Object.hasOwn(entrada, k))) {
    throw new BadRequestException({ codigo: 'VERIFICACION_HISTORICA_NO_ADMITIDA_EN_ALTA_ACTUAL' });
  }

  if (entrada.observacion !== undefined && typeof entrada.observacion !== 'string') {
    throw new BadRequestException({ codigo: 'CAMPO_INVALIDO', campo: 'observacion' });
  }

  return Object.freeze({
    ubicacionObservadaId: textoRequerido(entrada.ubicacionObservadaId, 'ubicacionObservadaId'),
    estadoAdministrativo: leerEstado(EstadoAdministrativo, entrada.estadoAdministrativo, 'estadoAdministrativo'),
    estadoOperativo: leerEstado(EstadoOperativo, entrada.estadoOperativo, 'estadoOperativo'),
    estadoObsolescencia: leerEstado(
      EstadoObsolescencia,
      entrada.estadoObsolescencia,
      'estadoObsolescencia',
    ),
    estadoUbicacion: leerEstado(EstadoUbicacion, entrada.estadoUbicacion, 'estadoUbicacion'),
    estadoResponsabilidad: leerEstado(
      EstadoResponsabilidad,
      entrada.estadoResponsabilidad,
      'estadoResponsabilidad',
    ),
    ...(entrada.observacion === undefined ? {} : { observacion: entrada.observacion.trim() || undefined }),
    evidenciaIds: leerEvidencias(entrada.evidenciaIds),
    actorId: textoRequerido(entrada.actorId, 'actorId'),
  });
}
