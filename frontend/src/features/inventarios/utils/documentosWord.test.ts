import { describe, expect, it } from "vitest";
import { descargarFormatoBajaWord } from "./formatoBajaWord";
import { descargarActaTraspasoWord } from "./actaTraspasoWord";

describe("Documentos institucionales Word (Sección 5.2 y 5.3)", () => {
  it("genera el Blob del formato institucional de baja con sus secciones", async () => {
    const blob = await descargarFormatoBajaWord({
      codigo: "BAJA-2026-TEST",
      solicitante: "Funcionario evaluador",
      motivo: "Daño irreparable",
      observaciones: "Tarjeta madre quemada tras pico de voltaje.",
      elementos: [
        {
          id: "elem-1",
          nombre: "Impresora HP LaserJet Pro",
          placa: "UD-150294",
          ubicacion: "Bodega principal",
          estadoOperativo: "FUERA_DE_SERVICIO",
        },
      ],
    });

    expect(blob).toBeDefined();
    expect(blob.size).toBeGreaterThan(0);
    expect(blob.type).toContain("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
  });

  it("genera el formato oficial GIF-PR-005-FR-008 de traslado con campos completos", async () => {
    const blob = await descargarActaTraspasoWord({
      codigo: "TR-2026-TEST",
      fecha: "2026/11/06",
      entrega: "Martha Rodríguez",
      entregaIdentificacion: "1020495881",
      entregaCorreo: "martha.rodriguez@cosmos.edu.co",
      entregaSede: "Sede Central",
      entregaCargo: "Docente de Planta",
      recibe: "Camilo Torres",
      recibeIdentificacion: "19283746",
      recibeCorreo: "camilo.torres@cosmos.edu.co",
      recibeSede: "Sede Calle 40",
      recibeCargo: "Docente de Carrera",
      observaciones: "Traspaso de activos por actualización de inventario institucional.",
      elementos: [
        {
          nombre: "Computador Dell OptiPlex",
          placa: "UD-20451",
          descripcionDetallada: "Computador Dell OptiPlex 7090 Core i7 16GB 512GB SSD",
          sede: "Sede Central",
          dependencia: "Facultad de Ingeniería · Sala 101",
          ubicacion: "Sala 101 · Puesto 01",
        },
      ],
    });

    expect(blob).toBeDefined();
    expect(blob.size).toBeGreaterThan(10000);
    expect(blob.type).toContain("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
  });
});
