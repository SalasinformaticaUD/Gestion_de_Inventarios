export type EventoAlerta = "PLACA_EN_CONFLICTO" | "STOCK_CRITICO" | "TRASPASO_PENDIENTE" | "IMPORTACION_FALLIDA" | "DOCUMENTO_LISTO";
export type AccionAlerta = "VER_DETALLE" | "IR_A_DEPURACION" | "IR_A_BODEGA" | "VER_TRASPASO" | "REINTENTAR";
export type AlertaInventario = { id: string; evento: EventoAlerta; titulo: string; mensaje: string; ambito: "GLOBAL" | "AULA" | "BODEGA"; accionesDisponibles: AccionAlerta[]; creadaEn: string };
export type NotificacionInventario = { id: string; evento: EventoAlerta; titulo: string; mensaje: string; leida: boolean; creadaEn: string };
export type ResultadoAccionAlerta = { aceptada: boolean; mensaje: string; destino?: string };
