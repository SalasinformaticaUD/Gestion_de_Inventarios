import { Prisma } from '@prisma/client';

/** Debe ejecutarse dentro de la transacción antes de leer el estado del elemento. */
export async function bloquearElemento(tx: Prisma.TransactionClient, elementoId: string): Promise<boolean> {
  const filas = await tx.$queryRaw<Array<{ id: string }>>`
    SELECT "id" FROM "Elemento" WHERE "id" = ${elementoId}::uuid FOR UPDATE
  `;
  return filas.length > 0;
}

/** Bloquea una sola vez cada elemento, siempre en el mismo orden. */
export async function bloquearElementos(tx: Prisma.TransactionClient, ids: ReadonlyArray<string>): Promise<void> {
  for (const id of [...new Set(ids.map((valor) => valor.toLowerCase()))].sort()) await bloquearElemento(tx, id);
}
