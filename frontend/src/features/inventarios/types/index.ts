import type { EstadoBaja, EstadoBodega, EstadoElemento, EstadoResponsabilidad, EstadoUbicacion } from "./estados";
import type { Insumo } from "./contratos";

export type EstadoAdministrativo = EstadoElemento;
export type EstadoOperativo = "OPERATIVO" | "EN_MANTENIMIENTO" | "FUERA_DE_SERVICIO";

export type Elemento = {
  id: string; placa?: string; nombre: string; categoria: string; ubicacion?: string;
  descripcionOperativa?: string; descripcionOficialLai?: string;
  aula?: string; responsable?: string; estadoAdministrativo: EstadoAdministrativo;
  estadoOperativo: EstadoOperativo; obsolescencia: "VIGENTE" | "OBSOLETO" | "SIN_EVALUAR";
  estadoUbicacion?: EstadoUbicacion; estadoResponsabilidad?: EstadoResponsabilidad;
  fuente: string; datosPendientes: string[]; observaciones: string; actualizadoEn: string;
};
export type Paginacion = { pagina: number; tamano: number; total: number };
export type ResultadoPaginado<T> = { items: T[] } & Paginacion;
export type FiltrosElementos = { buscar?: string; aula?: string; estado?: EstadoAdministrativo | ""; pagina?: number; tamano?: number; aulasAutorizadas?: string[] };
export type CrearElemento = Pick<Elemento, "nombre" | "categoria" | "ubicacion" | "aula" | "placa" | "responsable" | "observaciones">;
export type ResumenInventario = { activos: number; datosPendientes: number; conflictosPlaca: number; traspasosPendientes: number; transito: number; novedades: number; fotosFaltantes: number; stockBajo: number };
export type EventoHistorial = { fecha: string; tipo: string; descripcion: string; actor: string };
export type NivelStock = EstadoBodega;
export type InsumoBodega = Insumo;
export type ResumenBodega = { unidadesDisponibles: number; alertasStock: number; entregasMes: number; variantesActivas: number };
export type EventoKardex = { tipo: string; descripcion: string; saldoResultante: string; fecha?: string };
export type AlertaCategoria = { categoria: string; nivel: EstadoBodega; stockTotal: number; resumenVariantes: string; requiereSolicitudGlobal: boolean };
export type VistaBodega = { resumen: ResumenBodega; insumos: InsumoBodega[]; kardex: EventoKardex[]; alertasPorCategoria?: AlertaCategoria[] };
export type SolicitudOperacionBodega = {
  insumoId: string;
  tipo: "entrega" | "ingreso" | "apertura" | "ajuste";
  cantidad?: number;
  motivoAjuste?: string;
  saldoAnterior?: number;
  saldoNuevo?: number;
  receptorTipo?: "COSMOS" | "EXTERNO";
  receptorNombre?: string;
  receptorDocumento?: string;
  conNovedad?: boolean;
  observacionNovedad?: string;
};
export type ResultadoOperacionBodega = {
  aceptada: boolean;
  mensaje: string;
  nuevoSaldoNormalizado?: number;
  nuevoInventarioInicial?: number;
};
export type RegistroBajaHistorica = {
  id: string;
  codigo: string;
  elementoId: string;
  nombreElemento: string;
  placa?: string;
  ubicacionPrevia: string;
  responsablePrevio: string;
  motivo: "Daño irreparable" | "Obsolescencia técnica" | "Pérdida o hurto" | "Otro";
  observacion: string;
  evidenciaNombre?: string;
  fechaBaja: string;
  autorizadoPor: string;
  estado: EstadoBaja;
};
export * from "./estados";
export * from "./contratos";
export * from "./trabajos";
export * from "./alertas";
export * from "./importaciones";
