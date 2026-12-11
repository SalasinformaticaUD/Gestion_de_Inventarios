import type { Prisma } from '@prisma/client';
import { datosTecnicosVigentes } from './datos-tecnicos-vigentes';

export const seleccionDatosTecnicos = {
  datosTecnicos: true,
  hojaVida: { select: { datosTecnicos: true } },
} satisfies Prisma.ElementoSelect;

export function datosDeIdentidad(elemento: { datosTecnicos?: unknown; hojaVida?: { datosTecnicos: unknown } | null }) {
  return datosTecnicosVigentes(elemento.hojaVida?.datosTecnicos, elemento.datosTecnicos);
}

export function filtroTecnico(campo: string, valor: string): Prisma.ElementoWhereInput {
  return { OR: [
    { datosTecnicos: { path: [campo], equals: valor } },
    { hojaVida: { datosTecnicos: { path: [campo], equals: valor } } },
  ] };
}

export async function serieDistinguePlaca(
  tx: Prisma.TransactionClient, elementoId: string, placa: string, serie: string,
) {
  const otros = await tx.elemento.findMany({
    where: { placaNormalizada: placa, id: { not: elementoId }, AND: filtroTecnico('serie', serie) },
    select: seleccionDatosTecnicos,
  });
  return !otros.some(e => datosDeIdentidad(e).serie === serie);
}

type IdentidadElemento = Prisma.ElementoGetPayload<{
  select: typeof seleccionDatosTecnicos & { id: true; placaNormalizada: true };
}>;

export function correspondenciaSolicitudVigente(
  elemento: IdentidadElemento, placa: Prisma.JsonValue | undefined, revision: Prisma.JsonObject | undefined,
  candidatos: IdentidadElemento[],
): boolean {
  if (placa && placa !== elemento.placaNormalizada) return false;
  if (revision && revision.placaAlRevisar !== elemento.placaNormalizada) return false;
  if (revision?.serie && revision.serie !== datosDeIdentidad(elemento).serie) return false;
  if (!placa) return Boolean(revision);
  const otros = candidatos.filter(e => e.id !== elemento.id && e.placaNormalizada === placa);
  return !otros.length || (typeof revision?.serie === 'string' && !otros.some(e => datosDeIdentidad(e).serie === revision.serie));
}
