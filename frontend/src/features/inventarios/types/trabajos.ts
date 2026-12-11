export type CargaArchivo = { archivo: File; tipo: "IMPORTACION" | "EVIDENCIA" | "ACTA"; referencia?: string };
export type TrabajoInventario = { id: string; tipo: "IMPORTACION" | "EXPORTACION" | "DOCUMENTO"; estado: "PENDIENTE" | "PROCESANDO" | "COMPLETADO" | "FALLIDO"; mensaje?: string; creadoEn: string; resultadoId?: string };
export type ResultadoDescarga = { nombre: string; mimeType: string; contenido: Blob };
