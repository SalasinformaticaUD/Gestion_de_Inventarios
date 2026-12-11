import { BadRequestException } from '@nestjs/common';
import { EstadoOperativo } from '../domain/estados';

export interface CrearMantenimientoDto {
  readonly tipo: string;
  readonly descripcion: string;
  readonly responsable: string;
  readonly resultado?: string;
  readonly realizadoEn: Date;
  readonly estadoOperativoResultante?: EstadoOperativo;
  readonly evidenciaIds: ReadonlyArray<string>;
  readonly actorId: string;
}

export interface ActualizarMantenimientoDto {
  readonly descripcion?: string;
  readonly resultado?: string;
}

function registro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function requerido(valor: unknown, campo: string): string {
  if (typeof valor !== 'string' || valor.trim() === '') {
    throw new BadRequestException({ codigo: 'CAMPO_REQUERIDO', campo });
  }
  return valor.trim();
}

export function parsearCrearMantenimiento(entrada: unknown): CrearMantenimientoDto {
  if (!registro(entrada)) throw new BadRequestException({ codigo: 'CUERPO_INVALIDO' });
  const fecha = new Date(requerido(entrada.realizadoEn, 'realizadoEn'));
  if (Number.isNaN(fecha.getTime())) throw new BadRequestException({ codigo: 'CAMPO_INVALIDO', campo: 'realizadoEn' });
  if (entrada.resultado !== undefined && typeof entrada.resultado !== 'string') {
    throw new BadRequestException({ codigo: 'CAMPO_INVALIDO', campo: 'resultado' });
  }
  if (entrada.estadoOperativoResultante !== undefined &&
      !Object.values(EstadoOperativo).includes(entrada.estadoOperativoResultante as EstadoOperativo)) {
    throw new BadRequestException({ codigo: 'CAMPO_INVALIDO', campo: 'estadoOperativoResultante' });
  }
  const evidencias = entrada.evidenciaIds ?? [];
  if (!Array.isArray(evidencias) || evidencias.some((id) => typeof id !== 'string' || id.trim() === '') ||
      new Set(evidencias).size !== evidencias.length) {
    throw new BadRequestException({ codigo: 'CAMPO_INVALIDO', campo: 'evidenciaIds' });
  }
  return {
    tipo: requerido(entrada.tipo, 'tipo'),
    descripcion: requerido(entrada.descripcion, 'descripcion'),
    responsable: requerido(entrada.responsable, 'responsable'),
    ...(entrada.resultado === undefined ? {} : { resultado: entrada.resultado.trim() }),
    realizadoEn: fecha,
    ...(entrada.estadoOperativoResultante === undefined ? {} : { estadoOperativoResultante: entrada.estadoOperativoResultante as EstadoOperativo }),
    evidenciaIds: evidencias.map((id: string) => id.trim()),
    actorId: requerido(entrada.actorId, 'actorId'),
  };
}

export function parsearActualizarMantenimiento(entrada: unknown): ActualizarMantenimientoDto {
  if (!registro(entrada) || (!Object.hasOwn(entrada, 'descripcion') && !Object.hasOwn(entrada, 'resultado'))) {
    throw new BadRequestException({ codigo: 'SIN_CAMBIOS_EDITABLES' });
  }
  if (Object.keys(entrada).some((clave) => !['descripcion', 'resultado'].includes(clave))) {
    throw new BadRequestException({ codigo: 'CAMPO_NO_EDITABLE' });
  }
  return {
    ...(entrada.descripcion === undefined ? {} : { descripcion: requerido(entrada.descripcion, 'descripcion') }),
    ...(entrada.resultado === undefined ? {} : { resultado: requerido(entrada.resultado, 'resultado') }),
  };
}
