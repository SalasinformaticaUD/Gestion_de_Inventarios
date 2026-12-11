import type { EstadoBodega } from "./estados";

/** Entidades mínimas que el frontend recibe o envía a la API de Inventarios. */
export type Ubicacion = {
  id: string;
  nombre: string;
  tipo: "AULA" | "LABORATORIO" | "BODEGA" | "OTRA";
  sede?: string;
  estado?: string;
};

export type ProfesorResponsable = {
  id: string;
  nombreCompleto: string;
  identificador?: string;
  correo?: string;
  estado: "ACTIVO" | "INACTIVO";
};

export type UsuarioCosmos = {
  id: string;
  nombreCompleto: string;
  nombreUsuario: string;
  correo?: string;
  cargo?: string;
  permisos: string[];
};

export type Insumo = {
  id: string;
  categoria: string;
  producto: string;
  marca?: string;
  presentacion: string;
  factorPresentacion?: number;
  presentacionesCerradas: number;
  unidadesSueltas: number;
  saldoNormalizado: number;
  inventarioInicialVigente?: number;
  porcentajeDisponible?: number;
  nivel: EstadoBodega;
};
