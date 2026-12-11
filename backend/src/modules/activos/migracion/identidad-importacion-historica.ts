import type { Prisma } from '@prisma/client';
import { datosDeIdentidad, filtroTecnico, seleccionDatosTecnicos, serieDistinguePlaca } from '../domain/identidad-tecnica-elemento';

export interface PistasIdentidadHistorica {
  placa: string | null;
  nombre?: string;
  marca?: string;
  modelo?: string;
  serie?: string;
  codigoInterno?: string;
  ubicacionId?: string;
}

export interface VinculoImportacionHistorica {
  elementoId: string;
  placaAlRevisar: string | null;
  serie: string | null;
  justificacion: string;
  revisadoPor: string;
}

export const elementoVigente = { vigenteHasta: null, estadoAdministrativo: 'VIGENTE' } satisfies Prisma.ElementoWhereInput;

export async function proponerIdentidadHistorica(tx: Prisma.TransactionClient, pistas: PistasIdentidadHistorica) {
  const tokens = [...new Set(pistas.nombre?.toLowerCase().match(/[\p{L}\d]{3,}/gu) ?? [])].slice(0, 8);
  const campos = (['serie', 'codigoInterno', 'marca', 'modelo'] as const).flatMap(campo =>
    pistas[campo] ? [{ campo, valor: pistas[campo] }] : []);
  const ubicacionId = pistas.ubicacionId && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(pistas.ubicacionId)
    ? pistas.ubicacionId.toLowerCase() : null;
  const criterios = [
    ...tokens.map(t => ({ nombre: { contains: t, mode: 'insensitive' as const } })),
    ...campos.map(({ campo, valor }) => filtroTecnico(campo, valor)),
    ...(ubicacionId ? [{ ubicacionActualId: ubicacionId }] : []),
  ];
  if (!pistas.placa && !criterios.length) return [];
  const select = { id: true, nombre: true, placa: true, ubicacionActualId: true, ...seleccionDatosTecnicos } as const;
  const porSerie = pistas.serie ? await tx.elemento.findMany({
    where: { ...elementoVigente, ...(pistas.placa ? { placaNormalizada: pistas.placa } : {}), AND: filtroTecnico('serie', pistas.serie) },
    select, orderBy: { id: 'asc' }, take: 50,
  }) : [];
  const candidatos = await tx.elemento.findMany({
    where: { ...elementoVigente, ...(pistas.placa ? { placaNormalizada: pistas.placa } : { OR: criterios }) },
    select, orderBy: [{ nombre: 'asc' }, { id: 'asc' }], take: 50,
  });
  return [...new Map([...porSerie, ...candidatos].map(e => [e.id, e])).values()]
    .map(({ datosTecnicos, hojaVida, ...e }) => {
      const datos = datosDeIdentidad({ datosTecnicos, hojaVida });
      const coincidencias: string[] = campos.filter(({ campo, valor }) => datos[campo] === valor).map(c => c.campo);
      if (tokens.some(t => e.nombre.toLowerCase().includes(t))) coincidencias.push('nombre');
      if (ubicacionId && e.ubicacionActualId === ubicacionId) coincidencias.push('ubicacion');
      return { ...e, serie: typeof datos.serie === 'string' ? datos.serie : null, coincidencias };
    })
    .filter(e => pistas.placa || e.coincidencias.length)
    .sort((a, b) => Number(b.coincidencias.includes('serie')) - Number(a.coincidencias.includes('serie')) ||
      b.coincidencias.length - a.coincidencias.length || a.id.localeCompare(b.id))
    .slice(0, 10);
}

export async function validarVinculoHistorico(
  tx: Prisma.TransactionClient, pistas: PistasIdentidadHistorica, vinculo: VinculoImportacionHistorica,
) {
  const e = await tx.elemento.findFirst({
    where: { ...elementoVigente, id: vinculo.elementoId },
    select: { id: true, placaNormalizada: true, ...seleccionDatosTecnicos },
  });
  if (!e || e.placaNormalizada !== vinculo.placaAlRevisar || (pistas.placa && pistas.placa !== e.placaNormalizada)) {
    return 'VINCULO_INCOMPATIBLE_CON_PLACA';
  }
  const serieActual = datosDeIdentidad(e).serie;
  if ((vinculo.serie && serieActual !== vinculo.serie) ||
      (pistas.serie && typeof serieActual === 'string' && serieActual.trim() && serieActual !== pistas.serie)) {
    return 'VINCULO_INCOMPATIBLE_CON_SERIE';
  }
  if (!pistas.placa) return null;
  const otros = await tx.elemento.findMany({
    where: { placaNormalizada: pistas.placa, id: { not: e.id } }, select: { id: true }, take: 1,
  });
  if (otros.length && (!vinculo.serie || !await serieDistinguePlaca(tx, e.id, pistas.placa, vinculo.serie))) {
    return 'SERIE_NO_DISTINGUE_PLACA_REPETIDA';
  }
  return null;
}
