import { describe, expect, it } from "vitest";
import type { ItemDepuracion } from "../types/importaciones";
import { aplicarDecisionDepuracion, filtrarItemsDepuracion } from "../utils/depuracion";

describe("Semana 6 - Importaciones y depuración de datos (Sección 7)", () => {
  const itemsEjemplo: ItemDepuracion[] = [
    {
      id: "dep-01",
      campoFaltante: "Placa",
      tipoRegistro: "ACTIVO_FIJO",
      valorVigente: "Información no disponible",
      valorImportado: "UD-19421",
      reglaPrecedencia: "Precedencia física en sitio",
      severidad: "ALTA",
      estado: "PENDIENTE",
      fuente: "Inventario físico 2026-3",
      archivo: "Levantamiento_Sala_101.xlsx",
      version: "2026-3 (v1)",
      hoja: "Equipos",
      fila: 4,
      columna: "Col B",
    },
    {
      id: "dep-02",
      campoFaltante: "Ubicación",
      tipoRegistro: "ACTIVO_FIJO",
      valorVigente: "Sala 101 · Puesto 01",
      valorImportado: "Laboratorio 604",
      reglaPrecedencia: "Precedencia de aula física constatada",
      severidad: "MEDIA",
      estado: "PENDIENTE",
      fuente: "Inventario oficial profesor",
      archivo: "Inventario_Carlos_Mendez.xlsx",
      version: "2026-3 (v1)",
      hoja: "Hoja 1",
      fila: 14,
      columna: "Col E",
    },
    {
      id: "dep-03",
      campoFaltante: "Descripción",
      tipoRegistro: "INSUMO_BODEGA",
      valorVigente: "Cable UTP cat 6",
      valorImportado: "Cable UTP cat 6 Panduit",
      reglaPrecedencia: "Normalización de marca en bodega",
      severidad: "BAJA",
      estado: "RESUELTO",
      fuente: "Bodega de insumos",
      archivo: "Entradas_Octubre.xlsx",
      version: "2026-3 (v2)",
      hoja: "Entradas",
      fila: 9,
      columna: "Col D",
    },
  ];

  it("filtra correctamente por campo faltante, fuente, severidad, estado y tipo de registro", () => {
    // 1. Filtrar por severidad ALTA
    const porSeveridad = filtrarItemsDepuracion(itemsEjemplo, { severidad: "ALTA" });
    expect(porSeveridad).toHaveLength(1);
    expect(porSeveridad[0].id).toBe("dep-01");

    // 2. Filtrar por tipo de registro INSUMO_BODEGA
    const porTipo = filtrarItemsDepuracion(itemsEjemplo, { tipoRegistro: "INSUMO_BODEGA" });
    expect(porTipo).toHaveLength(1);
    expect(porTipo[0].id).toBe("dep-03");

    // 3. Filtrar por campo faltante Ubicación
    const porCampo = filtrarItemsDepuracion(itemsEjemplo, { campoFaltante: "Ubicación" });
    expect(porCampo).toHaveLength(1);
    expect(porCampo[0].id).toBe("dep-02");

    // 4. Filtrar por estado RESUELTO
    const porEstado = filtrarItemsDepuracion(itemsEjemplo, { estado: "RESUELTO" });
    expect(porEstado).toHaveLength(1);
    expect(porEstado[0].id).toBe("dep-03");

    // 5. Filtro combinado sin coincidencias
    const combinacionVacia = filtrarItemsDepuracion(itemsEjemplo, {
      severidad: "ALTA",
      tipoRegistro: "INSUMO_BODEGA",
    });
    expect(combinacionVacia).toHaveLength(0);
  });

  it("permite decisiones autorizadas y conserva la explicación obligatoria", () => {
    const item = itemsEjemplo[0];

    // Intento de decisión sin explicación debe lanzar error
    expect(() =>
      aplicarDecisionDepuracion(item, "ADOPTAR_IMPORTADO", "   ", "Administrador")
    ).toThrowError("La justificación o explicación de la decisión de depuración es obligatoria.");

    // Aplicación autorizada válida
    const resuelto = aplicarDecisionDepuracion(
      item,
      "ADOPTAR_IMPORTADO",
      "Se verificó la etiqueta física adherida al chasis.",
      "Administrador Cosmos"
    );

    expect(resuelto.estado).toBe("RESUELTO");
    expect(resuelto.decisionTomada).toBe("ADOPTAR_IMPORTADO");
    expect(resuelto.valorFinal).toBe("UD-19421");
    expect(resuelto.explicacion).toBe("Se verificó la etiqueta física adherida al chasis.");
    expect(resuelto.autorizadoPor).toBe("Administrador Cosmos");
    expect(resuelto.fechaDecision).toBeDefined();

    // Conserva la trazabilidad de origen intacta
    expect(resuelto.archivo).toBe("Levantamiento_Sala_101.xlsx");
    expect(resuelto.hoja).toBe("Equipos");
    expect(resuelto.fila).toBe(4);
    expect(resuelto.columna).toBe("Col B");
  });

  it("permite definir valor manual concertado con validación", () => {
    const item = itemsEjemplo[1];

    expect(() =>
      aplicarDecisionDepuracion(item, "VALOR_MANUAL", "Acordado en comité", "Administrador", "")
    ).toThrowError("Debe ingresar el valor manual concertado.");

    const resueltoManual = aplicarDecisionDepuracion(
      item,
      "VALOR_MANUAL",
      "Traslado temporal concertado en acta No. 12",
      "Administrador Cosmos",
      "Sala 101 · Puesto 03"
    );

    expect(resueltoManual.estado).toBe("RESUELTO");
    expect(resueltoManual.decisionTomada).toBe("VALOR_MANUAL");
    expect(resueltoManual.valorFinal).toBe("Sala 101 · Puesto 03");
  });
});
