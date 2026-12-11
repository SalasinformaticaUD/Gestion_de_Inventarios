export const catalogoEstados = {
  elemento: ["ACTIVO", "PENDIENTE", "BAJA"] as const,
  ubicacion: ["AL_DIA", "PENDIENTE", "ALERTA", "INACTIVA"] as const,
  responsabilidad: ["CONFIRMADA", "PENDIENTE", "INCONSISTENTE", "SIN_FUNCIONARIO"] as const,
  movimiento: ["BORRADOR", "EN_TRANSITO", "CONFIRMADO", "CON_NOVEDAD", "CANCELADO"] as const,
  traspaso: ["BORRADOR", "PENDIENTE_DE_FIRMA", "LEGALIZADO", "RECHAZADO", "CANCELADO"] as const,
  baja: ["SOLICITADA", "PENDIENTE_DE_EVIDENCIA", "AUTORIZADA", "APLICADA", "RECHAZADA"] as const,
  importacion: ["PENDIENTE", "PROCESANDO", "COMPLETADA", "FALLIDA", "CONFLICTO"] as const,
  bodega: ["DISPONIBLE", "BAJO", "CRÍTICO", "AGOTADO"] as const,
} as const;

export type EstadoElemento = typeof catalogoEstados.elemento[number];
export type EstadoUbicacion = typeof catalogoEstados.ubicacion[number];
export type EstadoResponsabilidad = typeof catalogoEstados.responsabilidad[number];
export type EstadoMovimiento = typeof catalogoEstados.movimiento[number];
export type EstadoTraspaso = typeof catalogoEstados.traspaso[number];
export type EstadoBaja = typeof catalogoEstados.baja[number];
export type EstadoImportacion = typeof catalogoEstados.importacion[number];
export type EstadoBodega = typeof catalogoEstados.bodega[number];

export const etiquetaEstado = (estado: string) => estado.replaceAll("_", " ");
