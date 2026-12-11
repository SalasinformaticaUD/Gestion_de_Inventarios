import { describe, expect, it } from "vitest";
import { agregarTrabajoCola, obtenerTrabajosCola, type TrabajoCola } from "./colaTrabajos";

describe("Gestor de cola de trabajos y descargas (Sección 5.1 y 5.4)", () => {
  it("obtiene la lista inicial de trabajos con estados coherentes", () => {
    const trabajos = obtenerTrabajosCola();
    expect(trabajos.length).toBeGreaterThanOrEqual(3);
    const completado = trabajos.find((t) => t.estado === "COMPLETADO");
    expect(completado).toBeDefined();
    expect(completado?.titulo).toContain("LAI");
  });

  it("agrega un nuevo trabajo de exportación LAI y lo ubica en la cola", () => {
    const nuevoTrabajo: TrabajoCola = {
      id: "job-lai-test-01",
      titulo: "Exportación · LAI Sala 101",
      detalle: "Resultado generado para 3 activo(s) (GIF-PR-003-FR-004)",
      estado: "COMPLETADO",
      archivoNombre: "LAI_Sala_101_corte_2026-10-27.csv",
      contenido: "AULA;ITEM;PLACA\nSala 101;1;UD-20451",
      mimeType: "text/csv;charset=utf-8;",
      fecha: "27 oct. 2026 · 08:30",
    };

    agregarTrabajoCola(nuevoTrabajo);
    const trabajos = obtenerTrabajosCola();
    const encontrado = trabajos.find((t) => t.id === "job-lai-test-01");
    expect(encontrado).toBeDefined();
    expect(encontrado?.estado).toBe("COMPLETADO");
    expect(encontrado?.archivoNombre).toBe("LAI_Sala_101_corte_2026-10-27.csv");
  });
});
