import type { Prisma } from '@prisma/client';

/** Toda escritura de existencias bloquea antes de leer; los lotes comparten el mismo orden. */
export async function bloquearInsumos(tx: Prisma.TransactionClient, ids: readonly string[]): Promise<void> {
  const ordenados = [...new Set(ids.map((id) => id.toLowerCase()))].sort();
  for (const id of ordenados) {
    await tx.$queryRaw`SELECT id FROM "InsumoBodega" WHERE id = ${id}::uuid FOR UPDATE`;
  }
}
