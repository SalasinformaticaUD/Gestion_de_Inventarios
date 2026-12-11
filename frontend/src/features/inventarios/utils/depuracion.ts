import type { FiltrosDepuracion, ItemDepuracion } from "../types/importaciones";

/**
 * Filtra los ítems de depuración combinando campo faltante, fuente, severidad, estado y tipo de registro.
 */
export function filtrarItemsDepuracion(items: ItemDepuracion[], filtros: FiltrosDepuracion): ItemDepuracion[] {
  return items.filter((item) => {
    if (filtros.campoFaltante && filtros.campoFaltante !== "Todos" && item.campoFaltante !== filtros.campoFaltante) {
      return false;
    }
    if (filtros.fuente && filtros.fuente !== "Todas" && !item.fuente.toLowerCase().includes(filtros.fuente.toLowerCase())) {
      return false;
    }
    if (filtros.severidad && filtros.severidad !== "Todas" && item.severidad !== filtros.severidad.toUpperCase()) {
      return false;
    }
    if (filtros.estado && filtros.estado !== "Todos" && item.estado !== filtros.estado.toUpperCase().replaceAll(" ", "_")) {
      return false;
    }
    if (filtros.tipoRegistro && filtros.tipoRegistro !== "Todos" && item.tipoRegistro !== filtros.tipoRegistro.toUpperCase().replaceAll(" ", "_")) {
      return false;
    }
    return true;
  });
}

/**
 * Aplica una decisión autorizada a un ítem de depuración, exigiendo justificación y conservando trazabilidad.
 */
export function aplicarDecisionDepuracion(
  item: ItemDepuracion,
  decision: "CONSERVAR_VIGENTE" | "ADOPTAR_IMPORTADO" | "VALOR_MANUAL",
  explicacion: string,
  autor: string,
  valorManual?: string
): ItemDepuracion {
  if (!explicacion.trim()) {
    throw new Error("La justificación o explicación de la decisión de depuración es obligatoria.");
  }

  let valorFinal = item.valorVigente;
  if (decision === "ADOPTAR_IMPORTADO") valorFinal = item.valorImportado;
  if (decision === "VALOR_MANUAL") {
    if (!valorManual?.trim()) {
      throw new Error("Debe ingresar el valor manual concertado.");
    }
    valorFinal = valorManual.trim();
  }

  return {
    ...item,
    estado: "RESUELTO",
    decisionTomada: decision,
    valorFinal,
    explicacion: explicacion.trim(),
    autorizadoPor: autor,
    fechaDecision: new Date().toLocaleDateString("es-CO", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }),
  };
}
