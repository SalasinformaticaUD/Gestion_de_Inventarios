import type { Prisma, RegistroImportacion } from '@prisma/client';

export type ClasificacionImportacion = 'LISTA' | 'INCOMPLETA' | 'DUPLICADA' | 'EN_CONFLICTO' | 'NO_RECONOCIDA';
export interface FilaFuente {
  hoja: string;
  fila: number;
  valores: Prisma.InputJsonObject;
}
export interface ValidacionFila {
  clasificacion: ClasificacionImportacion;
  motivos: string[];
  valoresNormalizados: Prisma.InputJsonObject;
}
export interface ContextoImportacion {
  importacionId: string;
  archivoId: string;
  actorId: string;
  opciones: Prisma.JsonValue;
}
/** El módulo de destino conserva sus reglas y recibe la transacción de cada fila. */
export interface AdaptadorImportacion {
  fuente: string;
  version: string;
  validarOpciones?(opciones: Prisma.JsonValue): Promise<void>;
  preparar?(filas: readonly FilaFuente[], contexto: ContextoImportacion): Promise<ReadonlyMap<string, ValidacionFila>>;
  validar(fila: FilaFuente, contexto: ContextoImportacion): Promise<ValidacionFila>;
  consolidar(registro: RegistroImportacion, contexto: ContextoImportacion, tx: Prisma.TransactionClient): Promise<Prisma.InputJsonObject>;
}
