import { unzipSync, zipSync, strFromU8, strToU8 } from "fflate";
import { PLANTILLA_DOCX_OFICIAL_B64 } from "./plantillaOficialTraspaso";

export type ElementoActaTraspaso = {
  nombre: string;
  ubicacion: string;
  placa?: string;
  descripcionDetallada?: string;
  sede?: string;
  dependencia?: string;
};

export type DatosActaTraspaso = {
  codigo?: string;
  fecha?: string;
  entrega: string;
  entregaIdentificacion?: string;
  entregaCorreo?: string;
  entregaSede?: string;
  entregaCargo?: string;
  recibe: string;
  recibeIdentificacion?: string;
  recibeCorreo?: string;
  recibeSede?: string;
  recibeCargo?: string;
  observaciones?: string;
  elementos: ElementoActaTraspaso[];
};

function base64ToUint8Array(base64: string): Uint8Array {
  if (typeof window !== "undefined" && typeof window.atob === "function") {
    const binary = window.atob(base64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }
  if (typeof Buffer !== "undefined") {
    return Uint8Array.from(Buffer.from(base64, "base64"));
  }
  return new Uint8Array(0);
}

function escapeXml(s?: string): string {
  if (!s) return "";
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function makeRun(text?: string): string {
  if (!text) return "";
  return `<w:r><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Times New Roman"/><w:lang w:val="es-ES"/></w:rPr><w:t xml:space="preserve"> ${escapeXml(text)}</w:t></w:r>`;
}

function populateTemplateRow(rowXml: string, values: string[]): string {
  let cellIdx = 0;
  return rowXml.replace(/<w:tc\b[\s\S]*?<\/w:tc>/g, (tcXml) => {
    const val = values[cellIdx++] || "";
    if (!val) return tcXml;
    const run = `<w:r><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:lang w:val="es-ES"/></w:rPr><w:t xml:space="preserve">${escapeXml(val)}</w:t></w:r>`;
    return tcXml.replace(/<\/w:p>/, `${run}</w:p>`);
  });
}

/**
 * Genera el Blob del formato oficial GIF-PR-005-FR-008 (V3) usando directamente la plantilla
 * binaria institucional sin modificar fuentes, colores, márgenes, encabezados ni logotipos.
 */
export async function generarBlobActaTraspasoWord(datos: DatosActaTraspaso): Promise<Blob> {
  const zipData = base64ToUint8Array(PLANTILLA_DOCX_OFICIAL_B64);
  const files = unzipSync(zipData);
  let xml = strFromU8(files["word/document.xml"]);

  // Localizar las tablas institucionales del documento
  const tblRegex = /<w:tbl\b[\s\S]*?<\/w:tbl>/g;
  const tblMatches: RegExpExecArray[] = [];
  let m: RegExpExecArray | null;
  while ((m = tblRegex.exec(xml)) !== null) {
    tblMatches.push(m);
  }

  if (tblMatches.length >= 3) {
    const rowRegex = /<w:tr\b[\s\S]*?<\/w:tr>/g;

    // TABLA 0: Datos del trámite
    const tbl0Xml = tblMatches[0][0];
    const rows0 = tbl0Xml.match(rowRegex) || [];

    const fields: Record<number, string | undefined> = {
      0: datos.fecha,
      2: datos.entrega,
      3: datos.entregaIdentificacion,
      4: datos.entregaCorreo,
      5: datos.entregaSede,
      6: datos.entregaCargo,
      8: datos.recibe,
      9: datos.recibeIdentificacion,
      10: datos.recibeCorreo,
      11: datos.recibeSede,
      12: datos.recibeCargo,
    };

    const newRows0 = rows0.map((r, idx) => {
      const val = fields[idx];
      if (val !== undefined && val.trim() !== "") {
        const run = makeRun(val.trim());
        return r.replace(/<\/w:p>/, `${run}</w:p>`);
      }
      return r;
    });

    const newTbl0Xml = tbl0Xml.replace(
      /(<w:tblPr>[\s\S]*?<\/w:tblPr><w:tblGrid>[\s\S]*?<\/w:tblGrid>)[\s\S]*?(<\/w:tbl>)/,
      `$1${newRows0.join("")}$2`
    );

    // TABLA 1: Relación de bienes (conservando exactamente las filas originales de la plantilla)
    const tbl1Xml = tblMatches[1][0];
    const rows1 = tbl1Xml.match(rowRegex) || [];
    const headerRow = rows1[0] || "";
    const templateDataRows = rows1.slice(1);
    const baseRowTemplate = templateDataRows[0] || "";

    const items = datos.elementos || [];
    const totalRows = Math.max(templateDataRows.length, items.length);
    const newRows1: string[] = [headerRow];

    for (let i = 0; i < totalRows; i++) {
      const rowTemplate = templateDataRows[i] || baseRowTemplate;
      if (i < items.length) {
        const it = items[i];
        newRows1.push(
          populateTemplateRow(rowTemplate, [
            String(i + 1),
            it.placa || "",
            it.descripcionDetallada || it.nombre || "",
            it.sede || "",
            it.dependencia || it.ubicacion || "",
          ])
        );
      } else {
        newRows1.push(rowTemplate);
      }
    }

    const newTbl1Xml = tbl1Xml.replace(
      /(<w:tblPr>[\s\S]*?<\/w:tblPr><w:tblGrid>[\s\S]*?<\/w:tblGrid>)[\s\S]*?(<\/w:tbl>)/,
      `$1${newRows1.join("")}$2`
    );

    // TABLA 2: Observaciones
    const tbl2Xml = tblMatches[2][0];
    let newTbl2Xml = tbl2Xml;
    if (datos.observaciones !== undefined && datos.observaciones.trim() !== "") {
      const obsRun = `<w:r><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:lang w:val="es-ES"/></w:rPr><w:t xml:space="preserve"> ${escapeXml(datos.observaciones.trim())}</w:t></w:r>`;
      const pMatch = tbl2Xml.match(/<w:p\b[\s\S]*?<\/w:p>/);
      if (pMatch) {
        const firstP = pMatch[0];
        const firstPMod = firstP.replace(/<\/w:p>/, `${obsRun}</w:p>`);
        newTbl2Xml = tbl2Xml.replace(firstP, firstPMod);
      }
    }

    xml =
      xml.slice(0, tblMatches[0].index) +
      newTbl0Xml +
      xml.slice(tblMatches[0].index + tblMatches[0][0].length, tblMatches[1].index) +
      newTbl1Xml +
      xml.slice(tblMatches[1].index + tblMatches[1][0].length, tblMatches[2].index) +
      newTbl2Xml +
      xml.slice(tblMatches[2].index + tblMatches[2][0].length);
  }

  files["word/document.xml"] = strToU8(xml);
  const newZipBytes = zipSync(files);

  return new Blob([newZipBytes as Uint8Array<ArrayBuffer>], {
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
}

/**
 * Descarga el documento oficial GIF-PR-005-FR-008 (V3) en formato Word (.docx).
 */
export async function descargarActaTraspasoWord(
  datos: DatosActaTraspaso,
  nombreArchivo?: string
): Promise<Blob> {
  const blob = await generarBlobActaTraspasoWord(datos);
  if (typeof window !== "undefined" && typeof document !== "undefined") {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const filename =
      nombreArchivo ||
      `solicitud-traslado-bien-${(datos.codigo || "traspaso").toLowerCase()}.docx`;
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }
  return blob;
}

export const generarActaTraspasoWordBlob = descargarActaTraspasoWord;
