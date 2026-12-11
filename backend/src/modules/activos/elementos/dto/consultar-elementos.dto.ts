import { BadRequestException } from '@nestjs/common';
import {
  EstadoAdministrativo,
  EstadoObsolescencia,
  EstadoOperativo,
  EstadoResponsabilidad,
  EstadoUbicacion,
} from '../../domain/estados';
import { normalizarPlaca } from '../../domain/normalizar-placa';
import { enteroPositivo } from '../../../../platform/pagination';

export interface ConsultarElementosDto {
  readonly buscar?: string;
  readonly placa?: string;
  readonly ubicacionId?: string;
  readonly aulaId?: string;
  readonly profesorId?: string;
  readonly estado?: string;
  readonly pagina: number;
  readonly tamano: number;
}

type RegistroConsulta = Readonly<Record<string, unknown>>;

function esRegistro(valor: unknown): valor is RegistroConsulta {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function textoOpcional(valor: unknown, campo: string): string | undefined {
  if (valor === undefined) {
    return undefined;
  }

  if (typeof valor !== 'string') {
    throw new BadRequestException({ codigo: 'CAMPO_INVALIDO', campo });
  }

  const texto = valor.trim();
  return texto.length === 0 ? undefined : texto;
}

export function parsearConsultarElementosDto(entrada: unknown): ConsultarElementosDto {
  if (!esRegistro(entrada)) {
    throw new BadRequestException({ codigo: 'CONSULTA_INVALIDA' });
  }

  const placa = textoOpcional(entrada.placa, 'placa');
  if (placa !== undefined && normalizarPlaca(placa) === null) {
    throw new BadRequestException({ codigo: 'CAMPO_INVALIDO', campo: 'placa' });
  }
  const estado = textoOpcional(entrada.estado, 'estado');
  const estadosValidos = new Set<string>([
    ...Object.values(EstadoAdministrativo),
    ...Object.values(EstadoOperativo),
    ...Object.values(EstadoObsolescencia),
    ...Object.values(EstadoUbicacion),
    ...Object.values(EstadoResponsabilidad),
  ]);
  if (estado !== undefined && !estadosValidos.has(estado)) {
    throw new BadRequestException({ codigo: 'CAMPO_INVALIDO', campo: 'estado' });
  }

  return Object.freeze({
    buscar: textoOpcional(entrada.buscar, 'buscar'),
    placa,
    ubicacionId: textoOpcional(entrada.ubicacionId, 'ubicacionId'),
    aulaId: textoOpcional(entrada.aulaId, 'aulaId'),
    profesorId: textoOpcional(entrada.profesorId, 'profesorId'),
    estado,
    pagina: enteroPositivo(entrada.pagina, 'pagina', 1),
    tamano: enteroPositivo(entrada.tamano, 'tamano', 25),
  });
}
