import type { EstadoBodega } from "../types/estados";
import type { AlertaCategoria, InsumoBodega } from "../types";

/** Calcula el porcentaje de existencias sobre el inventario inicial vigente. */
export function calcularPorcentajeStock(saldoNormalizado: number, inventarioInicial: number): number {
  if (inventarioInicial <= 0) return saldoNormalizado > 0 ? 100 : 0;
  return Math.max(0, Math.round((saldoNormalizado / inventarioInicial) * 100));
}

/** Determina el nivel de stock según el porcentaje sobre la base vigente. */
export function determinarNivelStock(porcentaje: number, saldoNormalizado: number): EstadoBodega {
  if (saldoNormalizado <= 0) return "AGOTADO";
  if (porcentaje <= 15) return "CRÍTICO";
  if (porcentaje <= 30) return "BAJO";
  return "DISPONIBLE";
}

/** Calcula la conversión de apertura de presentaciones a unidades sueltas sin alterar el saldo total. */
export function calcularAperturaPresentacion(
  presentacionesCerradas: number,
  unidadesSueltas: number,
  factor: number,
  cantidadAperturas = 1
) {
  if (cantidadAperturas > presentacionesCerradas) {
    throw new Error(`No es posible abrir ${cantidadAperturas} presentación(es): solo hay ${presentacionesCerradas} disponibles.`);
  }
  const nuevasCerradas = presentacionesCerradas - cantidadAperturas;
  const nuevasSueltas = unidadesSueltas + (cantidadAperturas * factor);
  const saldoTotal = (nuevasCerradas * factor) + nuevasSueltas;
  return {
    presentacionesCerradas: nuevasCerradas,
    unidadesSueltas: nuevasSueltas,
    saldoNormalizado: saldoTotal,
  };
}

/** Valida una entrega contra las existencias evitando saldo negativo. */
export function validarEntregaStock(saldoDisponible: number, cantidadSolicitada: number) {
  if (cantidadSolicitada <= 0) {
    return { valida: false, error: "La cantidad solicitada debe ser mayor a cero." };
  }
  if (cantidadSolicitada > saldoDisponible) {
    return {
      valida: false,
      error: `La cantidad solicitada (${cantidadSolicitada}) supera las existencias disponibles (${saldoDisponible} unidades). Operación rechazada para evitar saldo negativo.`,
    };
  }
  return { valida: true, saldoResultante: saldoDisponible - cantidadSolicitada };
}

/** Reabastece un insumo e incrementa el inventario inicial vigente reiniciando la base porcentual. */
export function calcularReabastecimiento(
  insumo: Pick<InsumoBodega, "presentacionesCerradas" | "unidadesSueltas" | "saldoNormalizado" | "inventarioInicialVigente" | "factorPresentacion">,
  presentacionesNuevas: number,
  unidadesNuevas = 0
) {
  const factor = insumo.factorPresentacion ?? 1;
  const nuevasCerradas = insumo.presentacionesCerradas + presentacionesNuevas;
  const nuevasSueltas = insumo.unidadesSueltas + unidadesNuevas;
  const nuevoSaldo = (nuevasCerradas * factor) + nuevasSueltas;
  // Al reabastecer, la base de inventario inicial vigente se reinicia al saldo resultante post-ingreso (base al 100%)
  const nuevoInicial = nuevoSaldo;
  const porcentaje = calcularPorcentajeStock(nuevoSaldo, nuevoInicial);
  const nivel = determinarNivelStock(porcentaje, nuevoSaldo);

  return {
    presentacionesCerradas: nuevasCerradas,
    unidadesSueltas: nuevasSueltas,
    saldoNormalizado: nuevoSaldo,
    inventarioInicialVigente: nuevoInicial,
    porcentajeDisponible: porcentaje,
    nivel,
  };
}

/**
 * Consolida alertas por categoría y compara con variantes individuales.
 * Regla clave: Si una marca o variante se agota pero la categoría conserva existencias suficientes,
 * la categoría NO produce una solicitud global de reabastecimiento.
 */
export function consolidarAlertasPorCategoria(insumos: InsumoBodega[]): AlertaCategoria[] {
  const porCategoria = new Map<string, InsumoBodega[]>();
  for (const item of insumos) {
    const list = porCategoria.get(item.categoria) ?? [];
    list.push(item);
    porCategoria.set(item.categoria, list);
  }

  const resultado: AlertaCategoria[] = [];

  for (const [categoria, variantes] of porCategoria.entries()) {
    const stockTotal = variantes.reduce((acc, v) => acc + v.saldoNormalizado, 0);
    const inicialTotal = variantes.reduce((acc, v) => acc + (v.inventarioInicialVigente ?? v.saldoNormalizado), 0);
    const porcentajeGlobal = calcularPorcentajeStock(stockTotal, inicialTotal);
    const nivelGlobal = determinarNivelStock(porcentajeGlobal, stockTotal);

    const agotadas = variantes.filter((v) => v.nivel === "AGOTADO");
    const criticas = variantes.filter((v) => v.nivel === "CRÍTICO");

    const partesResumen: string[] = [];
    if (agotadas.length > 0) {
      partesResumen.push(`${agotadas.length} variante(s) agotada(s) (${agotadas.map((a) => a.marca || a.producto).join(", ")})`);
    }
    if (criticas.length > 0) {
      partesResumen.push(`${criticas.length} en nivel crítico`);
    }

    // Requiere solicitud global SOLO si el saldo de la categoría completa está en nivel crítico o agotado
    const requiereSolicitudGlobal = nivelGlobal === "CRÍTICO" || nivelGlobal === "AGOTADO";

    let resumen = partesResumen.length ? partesResumen.join("; ") : "Existencias equilibradas en todas las variantes";
    if (agotadas.length > 0 && !requiereSolicitudGlobal) {
      resumen += " · La categoría conserva stock sustituto suficiente; no genera solicitud global.";
    }

    resultado.push({
      categoria,
      nivel: nivelGlobal,
      stockTotal,
      resumenVariantes: resumen,
      requiereSolicitudGlobal,
    });
  }

  return resultado;
}
