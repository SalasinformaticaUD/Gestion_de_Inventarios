import { describe, expect, it } from "vitest";
import { mockInventariosApi } from "../api/mockInventariosApi";
import { historialEjemplo } from "./historial";

describe("representación de conflictos e historial", () => {
  it("mantiene fuentes separadas para una placa en conflicto", async () => {
    const result = await mockInventariosApi.listar({ buscar: "UD-20451", tamano: 10 });
    expect(result.items).toHaveLength(2);
    expect(new Set(result.items.map((item) => item.fuente))).toEqual(new Set(["Inventario físico 2026-3", "Carga inicial"]));
  });

  it("conserva tipo, fecha, descripción y actor en los eventos", () => {
    expect(historialEjemplo).toHaveLength(3);
    expect(historialEjemplo.every((event) => Boolean(event.fecha && event.tipo && event.descripcion && event.actor))).toBe(true);
  });
});
