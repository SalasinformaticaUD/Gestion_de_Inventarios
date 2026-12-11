import { AlignmentType, Document, HeadingLevel, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } from "docx";

export type ElementoFormatoBaja = {
  id: string;
  nombre: string;
  placa?: string;
  ubicacion?: string;
  estadoOperativo?: string;
};

export type DatosFormatoBaja = {
  codigo: string;
  fecha?: string;
  solicitante: string;
  motivo: "Daño irreparable" | "Obsolescencia técnica" | "Pérdida o hurto" | "Otro";
  observaciones: string;
  elementos: ElementoFormatoBaja[];
};

function cell(text: string, bold = false) {
  return new TableCell({ children: [new Paragraph({ children: [new TextRun({ text, bold })] })] });
}

/** Genera el formato institucional Word para trámite de baja de activos. */
export async function descargarFormatoBajaWord(datos: DatosFormatoBaja) {
  const fecha = datos.fecha ?? new Date().toLocaleDateString("es-CO", { year: "numeric", month: "long", day: "numeric" });
  const filas = [
    new TableRow({
      children: [
        cell("Elemento", true),
        cell("Placa", true),
        cell("Última ubicación", true),
        cell("Estado operativo", true),
      ],
    }),
    ...datos.elementos.map((el) => new TableRow({
      children: [
        cell(el.nombre),
        cell(el.placa ?? "Sin placa"),
        cell(el.ubicacion ?? "Información no disponible"),
        cell(el.estadoOperativo ?? "Fuera de servicio"),
      ],
    })),
  ];

  const documento = new Document({
    sections: [{
      properties: {},
      children: [
        new Paragraph({ alignment: AlignmentType.CENTER, heading: HeadingLevel.TITLE, children: [new TextRun({ text: "SOLICITUD INSTITUCIONAL DE BAJA DE ACTIVOS", bold: true })] }),
        new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: `Radicado: ${datos.codigo} · Fecha: ${fecha}` })] }),
        new Paragraph({ text: "" }),
        new Paragraph({ children: [new TextRun({ text: "Solicitante / Custodio: ", bold: true }), new TextRun(datos.solicitante)] }),
        new Paragraph({ children: [new TextRun({ text: "Motivo institucional: ", bold: true }), new TextRun(datos.motivo)] }),
        new Paragraph({ children: [new TextRun({ text: "Justificación y concepto técnico: ", bold: true }), new TextRun(datos.observaciones || "Sin observaciones adicionales.")] }),
        new Paragraph({ text: "" }),
        new Paragraph({ heading: HeadingLevel.HEADING_2, text: "Relación de activos objeto de baja" }),
        new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: filas }),
        new Paragraph({ text: "" }),
        new Paragraph({
          children: [
            new TextRun({ text: "Constancia y efectos normativos: ", bold: true }),
            new TextRun("La desincorporación del inventario activo y el traspaso definitivo al inventario histórico únicamente surtirá efectos una vez sea verificada la evidencia técnica y aprobada por la autoridad competente en el backend institucional. Los expedientes, hojas de vida y documentos asociados permanecerán inmutables en el registro histórico."),
          ],
        }),
        new Paragraph({ text: "" }),
        new Paragraph({ text: "" }),
        new Paragraph({ text: "Firma funcionario solicitante: __________________________________________" }),
        new Paragraph({ text: "" }),
        new Paragraph({ text: "Concepto técnico / Mantenimiento: ______________________________________" }),
        new Paragraph({ text: "" }),
        new Paragraph({ text: "Autorización administrativa de baja: __________________________________" }),
      ],
    }],
  });

  const blob = await Packer.toBlob(documento);
  if (typeof window !== "undefined" && typeof document !== "undefined") {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `formato-baja-${datos.codigo.toLowerCase()}.docx`;
    link.click();
    URL.revokeObjectURL(url);
  }
  return blob;
}

export const generarFormatoBajaWordBlob = descargarFormatoBajaWord;
