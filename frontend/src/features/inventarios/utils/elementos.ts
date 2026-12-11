import type { Elemento } from "../types";

export function normalizarPlaca(placa?: string) {
  const value = placa?.trim().toUpperCase().replace(/\s+/g, "-");
  return value || undefined;
}

export function etiquetaEstadoElemento(elemento: Pick<Elemento, "estadoAdministrativo" | "estadoOperativo">) {
  return `${elemento.estadoAdministrativo} · ${elemento.estadoOperativo}`;
}

export function datosPendientes(elemento: Pick<Elemento, "datosPendientes">) {
  return elemento.datosPendientes.length ? elemento.datosPendientes.join(", ") : "Sin datos pendientes";
}
