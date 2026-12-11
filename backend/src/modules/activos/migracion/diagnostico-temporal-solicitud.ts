import { EstadoAdministrativo, TipoArchivo } from '@prisma/client';
import type { Prisma } from '@prisma/client';

const limitePorTipo = 5;

export async function consultarHechosTemporales(tx: Prisma.TransactionClient, ids: string[], fecha: Date) {
  const elementos = await tx.elemento.findMany({
    where: { id: { in: ids } },
    select: {
      id: true, vigenteDesde: true, vigenteHasta: true, estadoAdministrativo: true, estadoUbicacion: true,
      asignacionesResponsable: {
        where: { vigenteDesde: { gte: fecha } },
        orderBy: [{ vigenteDesde: 'asc' }, { id: 'asc' }], take: limitePorTipo + 1,
        select: { id: true, fuente: true, fuenteId: true, vigenteDesde: true, profesorResponsableId: true },
      },
      asignacionesUbicacion: {
        where: { vigenteDesde: { gte: fecha } },
        orderBy: [{ vigenteDesde: 'asc' }, { id: 'asc' }], take: limitePorTipo + 1,
        select: { id: true, fuente: true, fuenteId: true, vigenteDesde: true, ubicacionId: true },
      },
      estadosHistoricos: {
        where: { registradoEn: { gte: fecha }, OR: [
          { estadoAdministrativo: EstadoAdministrativo.DADO_DE_BAJA },
          { fuente: { in: ['MOVIMIENTO_INTERNO', 'EDICION_MANUAL', 'VERIFICACION_HISTORICA'] } },
        ] },
        orderBy: [{ registradoEn: 'asc' }, { id: 'asc' }], take: limitePorTipo + 1,
        select: { id: true, registradoEn: true, fuente: true, fuenteId: true, estadoAdministrativo: true },
      },
      mantenimientos: {
        where: { realizadoEn: { gte: fecha } },
        orderBy: [{ realizadoEn: 'asc' }, { id: 'asc' }], take: limitePorTipo + 1,
        select: { id: true, realizadoEn: true },
      },
      verificaciones: {
        where: { verificadaEn: { gte: fecha } },
        orderBy: [{ verificadaEn: 'asc' }, { id: 'asc' }], take: limitePorTipo + 1,
        select: { id: true, verificadaEn: true, ubicacionObservadaId: true, estadoAdministrativo: true },
      },
    },
  });
  const responsablesAlCorte = await tx.asignacionResponsable.findMany({
    where: {
      elementoId: { in: ids }, vigenteDesde: { lt: fecha },
      OR: [{ vigenteHasta: null }, { vigenteHasta: { gte: fecha } }],
    },
    orderBy: [{ vigenteDesde: 'desc' }, { id: 'asc' }],
    select: { id: true, elementoId: true, profesorResponsableId: true, fuente: true, fuenteId: true, vigenteDesde: true, vigenteHasta: true },
  });
  const porElemento = new Map<string, typeof responsablesAlCorte>();
  for (const asignacion of responsablesAlCorte) {
    const existentes = porElemento.get(asignacion.elementoId);
    if (existentes) existentes.push(asignacion);
    else porElemento.set(asignacion.elementoId, [asignacion]);
  }
  return new Map(elementos.map(e => [e.id, { ...e, responsablesAntesDelCorte: porElemento.get(e.id) ?? [] }]));
}

type Hechos = Awaited<ReturnType<typeof consultarHechosTemporales>> extends Map<string, infer E> ? E : never;

export function diagnosticarFechaSolicitud(hechos: Hechos, fechaEfectiva: Date, tipo: TipoArchivo, profesorEntregaId?: string) {
  const { asignacionesResponsable, asignacionesUbicacion, verificaciones, mantenimientos, estadosHistoricos, responsablesAntesDelCorte, ...vigenciaRegistrada } = hechos;
  const posterioresOSimultaneos = [
    ...asignacionesResponsable.slice(0, limitePorTipo).map(e => ({
      tipo: 'RESPONSABILIDAD', fecha: e.vigenteDesde, ...e,
    })),
    ...asignacionesUbicacion.slice(0, limitePorTipo).map(e => ({
      tipo: 'UBICACION', fecha: e.vigenteDesde, ...e,
    })),
    ...estadosHistoricos.slice(0, limitePorTipo).map(e => ({
      tipo: 'ESTADO', fecha: e.registradoEn, ...e,
    })),
    ...mantenimientos.slice(0, limitePorTipo).map(e => ({
      tipo: 'MANTENIMIENTO', fecha: e.realizadoEn, fuente: 'MANTENIMIENTO', fuenteId: e.id, ...e,
    })),
    ...verificaciones.slice(0, limitePorTipo).map(e => ({
      tipo: 'VERIFICACION', fecha: e.verificadaEn, fuente: 'VERIFICACION', fuenteId: e.id, ...e,
    })),
  ].sort((a, b) => a.fecha.getTime() - b.fecha.getTime() || a.tipo.localeCompare(b.tipo) || a.id.localeCompare(b.id));

  const hallazgos: string[] = [];
  if (fechaEfectiva < hechos.vigenteDesde) hallazgos.push('FECHA_ANTERIOR_A_VIGENCIA_REGISTRADA');
  if (hechos.vigenteHasta && fechaEfectiva >= hechos.vigenteHasta) hallazgos.push('FECHA_EN_O_DESPUES_DEL_CIERRE_REGISTRADO');
  if (hechos.vigenteHasta && fechaEfectiva < hechos.vigenteHasta) hallazgos.push('CIERRE_DE_VIGENCIA_POSTERIOR');
  if (tipo === TipoArchivo.BAJA && hechos.estadoAdministrativo === EstadoAdministrativo.VIGENTE) {
    hallazgos.push('BAJA_PROPUESTA_CON_BIEN_VIGENTE');
  }
  if (tipo === TipoArchivo.TRASPASO && asignacionesResponsable.length) {
    hallazgos.push('ASIGNACION_DE_RESPONSABILIDAD_SIMULTANEA_O_POSTERIOR');
  }
  if (tipo === TipoArchivo.TRASPASO && profesorEntregaId) {
    if (!responsablesAntesDelCorte.length) hallazgos.push('RESPONSABILIDAD_PREVIA_SIN_REGISTRO');
    else if (responsablesAntesDelCorte.length > 1) hallazgos.push('RESPONSABILIDAD_PREVIA_AMBIGUA');
    else if (responsablesAntesDelCorte[0].profesorResponsableId !== profesorEntregaId) {
      hallazgos.push('RESPONSABLE_DOCUMENTAL_DISTINTO_DEL_REGISTRADO');
    }
  }
  if (posterioresOSimultaneos.length) hallazgos.push('HECHOS_SIMULTANEOS_O_POSTERIORES');

  return {
    fechaEfectiva, vigenciaRegistrada, responsablesAntesDelCorte, profesorEntregaId: profesorEntregaId ?? null, hallazgos, posterioresOSimultaneos, limitePorTipo,
    hayMasHechos: [asignacionesResponsable, asignacionesUbicacion, verificaciones, mantenimientos, estadosHistoricos].some(eventos => eventos.length > limitePorTipo),
  };
}

export function conflictosAplicacionHistorica(
  hechos: Hechos, fecha: Date, tipo: TipoArchivo, profesorEntregaId?: string,
): string[] {
  const conflictos: string[] = [];
  if (hechos.estadoAdministrativo !== EstadoAdministrativo.VIGENTE || hechos.vigenteHasta || fecha <= hechos.vigenteDesde) {
    conflictos.push('VIGENCIA_INCOMPATIBLE');
  }
  if (tipo === TipoArchivo.TRASPASO && (hechos.asignacionesResponsable.length ||
      hechos.responsablesAntesDelCorte.length !== 1 ||
      hechos.responsablesAntesDelCorte[0].profesorResponsableId !== profesorEntregaId ||
      hechos.responsablesAntesDelCorte[0].vigenteHasta !== null)) {
    conflictos.push('RESPONSABILIDAD_TEMPORAL_INCOMPATIBLE');
  }
  if (tipo === TipoArchivo.BAJA && (hechos.asignacionesResponsable.length || hechos.asignacionesUbicacion.length ||
      hechos.verificaciones.length || hechos.mantenimientos.length || hechos.estadosHistoricos.length ||
      hechos.estadoUbicacion !== 'EN_UBICACION')) {
    conflictos.push('ACTIVIDAD_SIMULTANEA_O_POSTERIOR_A_BAJA');
  }
  return conflictos;
}