import { describe, expect, it } from "vitest";
import {
  calcularAperturaPresentacion,
  calcularPorcentajeStock,
  calcularReabastecimiento,
  consolidarAlertasPorCategoria,
  determinarNivelStock,
  validarEntregaStock,
} from "../utils/bodega";
import type { InsumoBodega } from "../types";

describe("Semana 5 - Bodega de insumos (Sección 6.3)", () => {
  it("prueba presentación '10 x 50 unidades' y apertura parcial", () => {
    // 10 cajas de resmas x 50 unidades cada una = 500 unidades
    const presentacionesCerradas = 10;
    const unidadesSueltas = 0;
    const factor = 50;

    // Abrir 2 presentaciones de 50
    const resultado = calcularAperturaPresentacion(presentacionesCerradas, unidadesSueltas, factor, 2);

    expect(resultado.presentacionesCerradas).toBe(8);
    expect(resultado.unidadesSueltas).toBe(100);
    // El saldo total normalizado debe permanecer intacto: (8 * 50) + 100 = 500
    expect(resultado.saldoNormalizado).toBe(500);

    // Intentar abrir más presentaciones de las existentes debe fallar
    expect(() => calcularAperturaPresentacion(2, 0, 50, 3)).toThrowError(
      "No es posible abrir 3 presentación(es): solo hay 2 disponibles."
    );
  });

  it("prueba entrega desde unidades sueltas y bloqueo de saldo negativo", () => {
    const saldoDisponible = 45;

    // Entrega válida menor o igual al saldo
    const entregaValida = validarEntregaStock(saldoDisponible, 15);
    expect(entregaValida.valida).toBe(true);
    expect(entregaValida.saldoResultante).toBe(30);

    // Entrega de exactamente todo el saldo
    const entregaTotal = validarEntregaStock(saldoDisponible, 45);
    expect(entregaTotal.valida).toBe(true);
    expect(entregaTotal.saldoResultante).toBe(0);

    // Entrega que supera las existencias disponibles: debe bloquearse para evitar saldo negativo
    const entregaInvalida = validarEntregaStock(saldoDisponible, 46);
    expect(entregaInvalida.valida).toBe(false);
    expect(entregaInvalida.error).toContain("supera las existencias disponibles");

    // Cantidad menor o igual a cero
    const entregaCero = validarEntregaStock(saldoDisponible, 0);
    expect(entregaCero.valida).toBe(false);
    expect(entregaCero.error).toBe("La cantidad solicitada debe ser mayor a cero.");
  });

  it("prueba reabastecimiento y reinicio de la base porcentual", () => {
    const insumo: Pick<InsumoBodega, "presentacionesCerradas" | "unidadesSueltas" | "saldoNormalizado" | "inventarioInicialVigente" | "factorPresentacion"> = {
      presentacionesCerradas: 1,
      unidadesSueltas: 2,
      saldoNormalizado: 14, // (1 * 12) + 2 = 14
      inventarioInicialVigente: 100, // 14% de 100 -> nivel crítico
      factorPresentacion: 12,
    };

    const porcentajeAntes = calcularPorcentajeStock(insumo.saldoNormalizado, insumo.inventarioInicialVigente!);
    expect(porcentajeAntes).toBe(14);
    expect(determinarNivelStock(porcentajeAntes, insumo.saldoNormalizado)).toBe("CRÍTICO");

    // Ingresan 8 cajas nuevas (8 * 12 = 96 und.)
    const reabastecido = calcularReabastecimiento(insumo, 8, 0);

    expect(reabastecido.presentacionesCerradas).toBe(9);
    expect(reabastecido.unidadesSueltas).toBe(2);
    expect(reabastecido.saldoNormalizado).toBe(110); // (9 * 12) + 2 = 110

    // La base porcentual se actualiza al nuevo volumen total y el stock vuelve a DISPONIBLE
    expect(reabastecido.inventarioInicialVigente).toBe(110);
    expect(reabastecido.porcentajeDisponible).toBe(100);
    expect(reabastecido.nivel).toBe("DISPONIBLE");
  });

  it("prueba que una marca agotada no produzca solicitud global si la categoría conserva existencias suficientes", () => {
    const insumosPapeleria: InsumoBodega[] = [
      {
        id: "marcador-pelikan",
        categoria: "Papelería",
        producto: "Marcador borrable negro",
        marca: "Pelikan",
        presentacion: "Caja x 12 und.",
        factorPresentacion: 12,
        presentacionesCerradas: 18,
        unidadesSueltas: 7,
        saldoNormalizado: 223,
        inventarioInicialVigente: 250,
        porcentajeDisponible: 89,
        nivel: "DISPONIBLE",
      },
      {
        id: "marcador-edding",
        categoria: "Papelería",
        producto: "Marcador borrable azul",
        marca: "Edding",
        presentacion: "Caja x 12 und.",
        factorPresentacion: 12,
        presentacionesCerradas: 0,
        unidadesSueltas: 0,
        saldoNormalizado: 0,
        inventarioInicialVigente: 50,
        porcentajeDisponible: 0,
        nivel: "AGOTADO",
      },
      {
        id: "pilas-duracell",
        categoria: "Mantenimiento",
        producto: "Pilas AA alcalinas",
        marca: "Duracell",
        presentacion: "Blíster x 4 und.",
        factorPresentacion: 4,
        presentacionesCerradas: 1,
        unidadesSueltas: 0,
        saldoNormalizado: 4,
        inventarioInicialVigente: 50,
        porcentajeDisponible: 8,
        nivel: "CRÍTICO",
      },
    ];

    const alertas = consolidarAlertasPorCategoria(insumosPapeleria);

    const alertaPapeleria = alertas.find((a) => a.categoria === "Papelería");
    expect(alertaPapeleria).toBeDefined();
    // Aunque la marca Edding esté agotada (0 und.), la categoría Papelería tiene 223 marcadores Pelikan (74% global)
    expect(alertaPapeleria?.nivel).toBe("DISPONIBLE");
    expect(alertaPapeleria?.requiereSolicitudGlobal).toBe(false);
    expect(alertaPapeleria?.resumenVariantes).toContain("1 variante(s) agotada(s) (Edding)");
    expect(alertaPapeleria?.resumenVariantes).toContain("La categoría conserva stock sustituto suficiente; no genera solicitud global");

    // En contraste, la categoría Mantenimiento solo tiene 4 unidades (8% del inicial), por lo que sí requiere solicitud
    const alertaMantenimiento = alertas.find((a) => a.categoria === "Mantenimiento");
    expect(alertaMantenimiento?.nivel).toBe("CRÍTICO");
    expect(alertaMantenimiento?.requiereSolicitudGlobal).toBe(true);
  });
});
