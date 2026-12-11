import {
  EstadoAdministrativo,
  EstadoObsolescencia,
  EstadoOperativo,
  EstadoResponsabilidad,
  EstadoUbicacion,
} from '../domain/estados';
export { EstadoResponsabilidad, EstadoUbicacion } from '../domain/estados';

/** Vista mínima de un elemento que puede compartirse con otros módulos. */
export interface ElementoResumen {
  readonly id: string;
  readonly nombre: string;
  readonly placa: string | null;
  readonly ubicacionActualId: string | null;
  readonly estadoAdministrativo: EstadoAdministrativo;
  readonly estadoUbicacion: EstadoUbicacion;
}

export interface UbicacionResumen {
  readonly id: string;
  readonly nombre: string;
}

export interface ResponsableResumen {
  readonly id: string;
  readonly nombre: string;
}

export interface ProfesorConsulta extends ResponsableResumen {
  readonly creadoEn: Date;
  readonly actualizadoEn: Date;
}
export interface UbicacionConsulta extends UbicacionResumen {
  readonly tipo: 'AULA' | 'LABORATORIO' | 'BODEGA' | 'OTRO';
  readonly vigenteDesde: Date;
  readonly vigenteHasta: Date | null;
  readonly creadoEn: Date;
  readonly actualizadoEn: Date;
}

export interface EstadoElementoActual {
  readonly administrativo: EstadoAdministrativo;
  readonly operativo: EstadoOperativo;
  readonly obsolescencia: EstadoObsolescencia;
  readonly ubicacion: EstadoUbicacion;
  readonly responsabilidad: EstadoResponsabilidad;
}

/**
 * Detalle estable para consumidores externos. No expone entidades ni relaciones Prisma.
 */
export interface ElementoDetalle extends ElementoResumen {
  readonly estados: EstadoElementoActual;
  readonly ubicacionActual: UbicacionResumen | null;
  readonly responsableActual: ResponsableResumen | null;
}

export type FuenteCambioUbicacion = 'MOVIMIENTO' | 'MOVIMIENTO_INTERNO' | 'RESOLUCION_MOVIMIENTO' | 'VERIFICACION' | 'IMPORTACION';

export interface CambioEstadoUbicacionCmd {
  readonly elementoId: string;
  readonly estadoDestino: EstadoUbicacion.EN_TRANSITO | EstadoUbicacion.CON_NOVEDAD_DE_TRASLADO;
  readonly fuenteId: string;
  readonly actorId: string;
}

export interface CambioUbicacionCmd {
  readonly elementoId: string;
  readonly ubicacionDestinoId: string;
  readonly ubicacionOrigenEsperadaId?: string;
  readonly fuente: FuenteCambioUbicacion;
  readonly fuenteId: string;
  readonly actorId: string;
}

export type FuenteCambioResponsabilidad =
  | 'CONCILIACION'
  | 'RESOLUCION_MANUAL'
  | 'TRASPASO'
  | 'IMPORTACION';

export interface CambioResponsabilidadCmd {
  readonly elementoId: string;
  readonly profesorResponsableDestinoId: string | null;
  /** Fecha firmada por la fuente; si se omite, se usa el momento de aplicación. */
  readonly fechaEfectiva?: Date;
  /** Evita aplicar un traspaso cuando el responsable cambió después de crearlo. */
  readonly profesorResponsableAnteriorId?: string;
  readonly estadoResponsabilidad: EstadoResponsabilidad;
  readonly fuente: FuenteCambioResponsabilidad;
  readonly fuenteId: string;
  readonly actorId: string;
}

/**
 * Marcador deliberadamente opaco para que el contrato no dependa del cliente Prisma.
 */
export type TransaccionActivos = unknown;

/**
 * Contrato público del Núcleo de activos, desacoplado de Prisma y NestJS.
 */
export interface ActivosApi {
  /** Lecturas de catálogo por conjunto; incluyen registros históricos y no adquieren bloqueos. */
  profesoresPorIds(ids: ReadonlyArray<string>, tx?: TransaccionActivos): Promise<ReadonlyArray<ProfesorConsulta>>;
  ubicacionesPorIds(ids: ReadonlyArray<string>, tx?: TransaccionActivos): Promise<ReadonlyArray<UbicacionConsulta>>;
  /** Antes de encadenar comandos sobre varios elementos, bloquear todo el conjunto en la misma transacción. */
  bloquearConjunto(ids: ReadonlyArray<string>, tx: TransaccionActivos): Promise<void>;
  /** bloquear=false permite vistas de lectura coherentes sin reservar elementos para comandos. */
  resumenPorIds(ids: ReadonlyArray<string>, tx?: TransaccionActivos, bloquear?: boolean): Promise<ReadonlyArray<ElementoResumen>>;
  detallesPorIds(ids: ReadonlyArray<string>, tx?: TransaccionActivos): Promise<ReadonlyArray<ElementoDetalle>>;
  detalle(id: string): Promise<ElementoDetalle | null>;
  /** Consulta de lectura para consumidores que deban validar un destino sin acceder a tablas del Núcleo. */
  ubicacionVigente(id: string, tx?: TransaccionActivos): Promise<UbicacionResumen | null>;
  /** La implementación normaliza la entrada antes de comparar con la placa almacenada. */
  buscarPorPlaca(placa: string): Promise<ReadonlyArray<ElementoResumen>>;
  cambiarUbicacion(
    comando: CambioUbicacionCmd,
    tx?: TransaccionActivos,
  ): Promise<ElementoDetalle>;
  cambiarEstadoUbicacion(
    comando: CambioEstadoUbicacionCmd,
    tx?: TransaccionActivos,
  ): Promise<ElementoDetalle>;
  cambiarResponsabilidad(
    comando: CambioResponsabilidadCmd,
    tx?: TransaccionActivos,
  ): Promise<ElementoDetalle>;
  cambiarVigencia(
    id: string,
    vigente: boolean,
    fuenteId: string,
    actorId: string,
    tx?: TransaccionActivos,
    fechaEfectiva?: Date,
  ): Promise<ElementoDetalle>;
}

export const ACTIVOS_API = Symbol('ACTIVOS_API');
