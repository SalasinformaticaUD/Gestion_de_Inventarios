export type EstadoFilaImportacion = "LISTA" | "INCOMPLETA" | "DUPLICADA" | "EN_CONFLICTO" | "NO_RECONOCIDA";

export type CoincidenciaAproximada = {
  elementoId: string;
  nombre: string;
  placa?: string;
  ubicacion?: string;
  similitudPorcentaje: number;
  razon: string;
};

export type FilaImportacion = {
  id: number;
  placa: string;
  descripcion: string;
  estado: EstadoFilaImportacion;
  fuente: string;
  archivo: string;
  hoja: string;
  fila: number;
  columna: string;
  selected: boolean;
  candidatoAproximado?: CoincidenciaAproximada;
  coincidenciaValidada?: boolean;
};

export type EstadoDepuracion = "PENDIENTE" | "EN_REVISION" | "RESUELTO";
export type SeveridadDepuracion = "ALTA" | "MEDIA" | "BAJA";
export type TipoRegistroDepuracion = "ACTIVO_FIJO" | "INSUMO_BODEGA" | "UBICACION";

export type ItemDepuracion = {
  id: string;
  campoFaltante: "Placa" | "Ubicación" | "Responsable" | "Descripción" | "Fotografía";
  tipoRegistro: TipoRegistroDepuracion;
  valorVigente: string;
  valorImportado: string;
  reglaPrecedencia: string;
  severidad: SeveridadDepuracion;
  estado: EstadoDepuracion;
  fuente: string;
  archivo: string;
  version: string;
  hoja: string;
  fila: number;
  columna: string;
  decisionTomada?: "CONSERVAR_VIGENTE" | "ADOPTAR_IMPORTADO" | "VALOR_MANUAL";
  valorFinal?: string;
  explicacion?: string;
  autorizadoPor?: string;
  fechaDecision?: string;
};

export type FiltrosDepuracion = {
  campoFaltante?: string;
  fuente?: string;
  severidad?: string;
  estado?: string;
  tipoRegistro?: string;
};
