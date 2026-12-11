import { BadRequestException } from '@nestjs/common';

export interface FilaInventarioEntrada { readonly numeroFila: number; readonly placa?: string | null; readonly descripcionLiteral: string; readonly datosFuente?: Record<string, unknown> }
export interface CreateInventarioProfesorDto { readonly profesorResponsableId: string; readonly referenciaArchivo: string; readonly fechaFuente: Date; readonly actorId: string; readonly filas: ReadonlyArray<FilaInventarioEntrada> }

function registro(valor: unknown): valor is Readonly<Record<string, unknown>> { return typeof valor === 'object' && valor !== null && !Array.isArray(valor); }
function requerido(valor: unknown, campo: string): string { if (typeof valor !== 'string' || valor.trim() === '') throw new BadRequestException({ codigo: 'CAMPO_REQUERIDO', campo }); return valor.trim(); }
function textoLiteral(valor: unknown, campo: string): string { if (typeof valor !== 'string' || valor.trim() === '') throw new BadRequestException({ codigo: 'CAMPO_REQUERIDO', campo }); return valor; }

export function parsearCreateInventarioProfesor(entrada: unknown): CreateInventarioProfesorDto {
  if (!registro(entrada) || !Array.isArray(entrada.filas)) throw new BadRequestException({ codigo: 'CUERPO_INVALIDO' });
  if (entrada.filas.length > 100) throw new BadRequestException({ codigo: 'INVENTARIO_MANUAL_MAXIMO_100_FILAS_USAR_IMPORTACION' });
  const fecha = new Date(requerido(entrada.fechaFuente, 'fechaFuente'));
  if (Number.isNaN(fecha.getTime())) throw new BadRequestException({ codigo: 'CAMPO_INVALIDO', campo: 'fechaFuente' });
  const filas = entrada.filas.map((fila, indice) => {
    if (!registro(fila) || !Number.isSafeInteger(fila.numeroFila) || (fila.numeroFila as number) < 1) throw new BadRequestException({ codigo: 'CAMPO_INVALIDO', campo: `filas[${indice}].numeroFila` });
    if (fila.placa !== undefined && fila.placa !== null && typeof fila.placa !== 'string') throw new BadRequestException({ codigo: 'CAMPO_INVALIDO', campo: `filas[${indice}].placa` });
    return Object.freeze({ numeroFila: fila.numeroFila as number, placa: fila.placa as string | null | undefined, descripcionLiteral: textoLiteral(fila.descripcionLiteral, `filas[${indice}].descripcionLiteral`), ...(registro(fila.datosFuente) ? { datosFuente: fila.datosFuente } : {}) });
  });
  if (new Set(filas.map((fila) => fila.numeroFila)).size !== filas.length) throw new BadRequestException({ codigo: 'FILAS_DUPLICADAS' });
  return Object.freeze({ profesorResponsableId: requerido(entrada.profesorResponsableId, 'profesorResponsableId'), referenciaArchivo: requerido(entrada.referenciaArchivo, 'referenciaArchivo'), fechaFuente: fecha, actorId: requerido(entrada.actorId, 'actorId'), filas });
}
