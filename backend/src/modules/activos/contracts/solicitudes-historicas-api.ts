export type TipoSolicitudHistorica = 'TRASPASO' | 'BAJA';

export interface LoteSolicitudHistorica {
  readonly elementoIds: readonly string[];
  readonly fechaEfectiva: Date;
  readonly soporteId: string;
  readonly conceptoTecnicoId: string | null;
  readonly justificacion: string;
  readonly profesorEntregaId: string | null;
  readonly profesorRecibeId: string | null;
  readonly hallazgos: readonly { elementoId: string; motivos: readonly string[]; detalle: unknown }[];
}

export interface SolicitudesHistoricasApi {
  prepararAplicacion(id: string, tipo: TipoSolicitudHistorica, actorId: string, tx: unknown): Promise<LoteSolicitudHistorica | { aplicada: true }>;
  marcarAplicada(id: string, tipo: TipoSolicitudHistorica, tx: unknown): Promise<void>;
}

export const SOLICITUDES_HISTORICAS_API = Symbol('SOLICITUDES_HISTORICAS_API');
