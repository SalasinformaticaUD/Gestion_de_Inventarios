import { describe, expect, it } from "vitest";
import { cosmosRequestHeaders, inventorySessionContext } from "./cosmosSession";

describe("ámbitos de aula de Cosmos", () => {
  it("expone únicamente las aulas autorizadas por la sesión", () => {
    const context = inventorySessionContext({
      tokenAcceso: "token-prueba",
      usuario: { id: "usr-1", nombreCompleto: "Usuario de prueba", permisos: ["INVENTARIOS_VER"] },
      inventarios: { aulas: ["Sala 101", "Sala 203"] },
    });
    expect(context.aulasAutorizadas).toEqual(["Sala 101", "Sala 203"]);
    expect(context.aulasAutorizadas).not.toContain("Sala 102");
  });

  it("no inventa un ámbito cuando la sesión no lo entrega", () => {
    const context = inventorySessionContext({ usuario: { id: "usr-2", nombreUsuario: "consulta", permisos: [] } });
    expect(context.aulasAutorizadas).toBeNull();
  });

  it("propaga únicamente el ámbito concedido hacia la API", () => {
    const headers = cosmosRequestHeaders({
      tokenAcceso: "token-prueba",
      usuario: { id: "usr-3", nombreCompleto: "Operador", ambitosInventario: { aulas: ["Sala 101"] } },
    });
    expect(headers).toMatchObject({ Authorization: "Bearer token-prueba", "x-cosmos-user-id": "usr-3", "x-cosmos-aulas": "Sala 101" });
    expect(headers["x-cosmos-aulas"]).not.toContain("Sala 102");
  });
});
