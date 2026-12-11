import { describe, expect, it } from "vitest";
import { mockInventariosApi } from "./mockInventariosApi";

describe("inventario global", () => {
  it("muestra un resultado vacío cuando ningún filtro coincide", async () => {
    const result = await mockInventariosApi.listar({ buscar: "elemento-inexistente" });
    expect(result.items).toEqual([]);
    expect(result.total).toBe(0);
  });

  it("conserva total y divide resultados en páginas", async () => {
    const first = await mockInventariosApi.listar({ pagina: 1, tamano: 2 });
    const second = await mockInventariosApi.listar({ pagina: 2, tamano: 2 });
    expect(first.items).toHaveLength(2);
    expect(second.items).toHaveLength(2);
    expect(first.total).toBe(second.total);
    expect(first.items[0]?.id).not.toBe(second.items[0]?.id);
  });

  it("combina búsqueda, aula y estado sin mezclar resultados", async () => {
    const result = await mockInventariosApi.listar({ buscar: "Dell", aula: "Sala 101", estado: "ACTIVO" });
    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toMatchObject({ placa: "UD-20451", aula: "Sala 101", estadoAdministrativo: "ACTIVO" });
  });

  it("conserva elementos sin placa, profesor o datos completos", async () => {
    const result = await mockInventariosApi.listar({ buscar: "Video beam Epson" });
    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.nombre).toBe("Video beam Epson PowerLite");
    expect(result.items[0]?.placa).toBeUndefined();
    expect(result.items[0]?.responsable).toBeUndefined();
    expect(result.items[0]?.datosPendientes).toEqual(expect.arrayContaining(["Placa", "Profesor responsable"]));
  });

  it("permite buscar por ubicación física y detecta placa duplicada sin sobrescribir el registro previo", async () => {
    const byLocation = await mockInventariosApi.listar({ buscar: "Gabinete principal" });
    expect(byLocation.items).toHaveLength(1);
    expect(byLocation.items[0]?.id).toBe("a7f4-003");

    const created = await mockInventariosApi.crear({
      nombre: "Teclado mecánico",
      categoria: "Periféricos",
      ubicacion: "Puesto 05",
      aula: "Sala 101",
      placa: "UD-20452",
      responsable: "Martha Rodríguez",
      observaciones: "",
    });
    expect(created.datosPendientes).toContain("Validar placa");
    const duplicateMatches = await mockInventariosApi.listar({ buscar: "UD-20452" });
    expect(duplicateMatches.items.length).toBeGreaterThanOrEqual(2);
  });
});
