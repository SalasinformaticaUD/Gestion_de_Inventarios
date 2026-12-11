import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
// UMD upstream MIT vendorizado para despliegues sin red; no requiere navegador ni Python.
const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');
export interface CapturaHojaVida {
  documento: Record<string, unknown>;
  datosTecnicos: Record<string, unknown>;
  fotografiaBase64: string;
  capturadaEn: string;
}
export async function renderizarHojaVida(
  datos: CapturaHojaVida,
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const header = await pdf.embedPng(
    await readFile(join(__dirname, 'plantillas/encabezado.png')),
  );
  const clean = (v: unknown) =>
    (typeof v === 'object' && v !== null
      ? JSON.stringify(v)
      : typeof v === 'string'
        ? v
        : typeof v === 'number' || typeof v === 'boolean'
          ? String(v)
          : ''
    )
      .normalize('NFC')
      .replace(
        /[^\x20-\x7e\xa0-\xff\n]/gu,
        (ch) => '\\u' + ch.codePointAt(0)!.toString(16),
      );
  const lines = (value: unknown, width: number, size = 5): string[] => {
    const out: string[] = [];
    let line = '';
    for (const ch of clean(value)) {
      if (ch === '\n' || font.widthOfTextAtSize(line + ch, size) > width) {
        out.push(line);
        line = ch === '\n' ? '' : ch;
      } else line += ch;
    }
    out.push(line);
    return out;
  };
  let page: any;
  let y = 0;
  const start = () => {
    page = pdf.addPage([792, 612]);
    page.drawRectangle({
      x: 50,
      y: 56,
      width: 473,
      height: 500,
      borderWidth: 0.5,
      borderColor: rgb(0, 0, 0),
    });
    page.drawImage(header, { x: 55, y: 526, width: 465, height: 28 });
    y = 526;
  };
  const row = (
    values: unknown[],
    widths: number[],
    height: number,
    shade = false,
    size = 5,
  ) => {
    let x = 55;
    for (let i = 0; i < widths.length; i++) {
      page.drawRectangle({
        x,
        y: y - height,
        width: widths[i],
        height,
        borderWidth: 0.45,
        borderColor: rgb(0, 0, 0),
        color: shade ? rgb(0.82, 0.82, 0.82) : rgb(1, 1, 1),
      });
      lines(values[i], widths[i] - 4, size).forEach((line, n) =>
        page.drawText(line, {
          x: x + 2,
          y: y - size - 1 - n * (size + 1),
          size,
          font: shade ? bold : font,
        }),
      );
      x += widths[i];
    }
    y -= height;
  };
  const d = datos.documento;
  const t = datos.datosTecnicos;
  start();
  row(['1. INFORMACIÓN DEL EQUIPO'], [465], 9, true);
  const campos = [
    ['DEPENDENCIA', t.dependencia],
    ['UBICACIÓN', d.ubicacionActual],
    ['NOMBRE DEL EQUIPO', d.nombre],
    ['PROVEEDOR', t.proveedor],
    ['MARCA', t.marca],
    ['REFERENCIA/MODELO', t.modelo ?? t.referencia],
    ['CÓDIGO DE INVENTARIO', d.placa],
    ['# SERIE', t.serie],
    ['CÓDIGO INTERNO', t.codigoInterno],
    ['FECHA DE ADQUISICIÓN', t.fechaAdquisicion],
    ['# FACTURA COMPRA', t.facturaCompra],
    ['# REMISIÓN COMPRA', t.remisionCompra],
    ['VALOR DE COMPRA', t.valorCompra],
    ['TIEMPO DE GARANTÍA', t.tiempoGarantia],
    ['TIEMPO DE VIDA ÚTIL', t.vidaUtil],
    ['FRECUENCIA DE MTTO', t.frecuenciaMantenimiento],
    ['POTENCIA ELÉCTRICA', t.potenciaElectrica],
    ['PAÍS DE ORIGEN', t.paisOrigen],
    ['TIPO DE USO', t.tipoUso],
    ['RESPONSABLE VIGENTE', d.profesorResponsable],
  ];
  const photoTop = y;
  for (let i = 0; i < campos.length; i += 2)
    row(
      [campos[i][0], campos[i][1], campos[i + 1][0], campos[i + 1][1]],
      [106, 106, 75, 85],
      7,
      false,
      4,
    );
  page.drawRectangle({
    x: 427,
    y: y,
    width: 93,
    height: photoTop - y,
    borderWidth: 0.45,
    color: rgb(1, 1, 1),
  });
  if (datos.fotografiaBase64) {
    const bytes = Buffer.from(datos.fotografiaBase64, 'base64');
    const image =
      bytes[0] === 137 ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
    const scale = Math.min(85 / image.width, (photoTop - y - 8) / image.height);
    page.drawImage(image, {
      x: 431 + (85 - image.width * scale) / 2,
      y: y + 4 + (photoTop - y - 8 - image.height * scale) / 2,
      width: image.width * scale,
      height: image.height * scale,
    });
  }
  row(['2. ESPECIFICACIONES TÉCNICAS'], [465], 9, true);
  const detalles = Object.entries(t)
    .map(([k, v]) => k + ': ' + clean(v))
    .join(' | ');
  const spec = lines(detalles, 461);
  for (let i = 0; i < spec.length; i += 12) {
    if (y - Math.min(12, spec.length - i) * 6 < 80) {
      start();
      row(['2. ESPECIFICACIONES TÉCNICAS (continuación)'], [465], 9, true);
    }
    row(
      [spec.slice(i, i + 12).join('\n')],
      [465],
      Math.max(24, Math.min(12, spec.length - i) * 6 + 6),
    );
  }
  row(
    ['¿Cuenta con manual?', t.cuentaManual, 'Accesorios', t.accesorios],
    [100, 120, 80, 165],
    12,
  );
  const widths = [14, 38, 57, 95, 26, 82, 55, 98];
  const tableHeader = () => {
    row(['3. HISTORIAL DE MANTENIMIENTO'], [465], 9, true);
    row(
      [
        'CONVENCIÓN TIPO DE MANTENIMIENTO: MIP / MEP predictivo; MIPV / MEPV preventivo; MIC / MEC correctivo',
      ],
      [465],
      12,
      true,
      4,
    );
    row(
      [
        'ITEM',
        'TIPO',
        'FECHA',
        'EMPRESA CONTRATADA',
        'GARANTÍA',
        'ESPECIFICACIONES',
        'RESPONSABLE',
        'OBSERVACIONES / REPUESTOS',
      ],
      widths,
      18,
      true,
      4,
    );
  };
  if (y < 160) start();
  tableHeader();
  const mantenimientos = (d.mantenimientos ?? []) as Record<string, unknown>[];
  for (let i = 0; i < Math.max(8, mantenimientos.length); i++) {
    const m = mantenimientos[i];
    const values = m
      ? [
          i + 1,
          m.tipo,
          m.realizadoEn,
          '',
          '',
          [m.descripcion, m.resultado ? 'Resultado: '+clean(m.resultado) : ''].filter(Boolean).join('\n'),
          m.responsable,
          m.observaciones ?? '',
        ]
      : [i + 1, '', '', '', '', '', '', ''];
    const parts = values.map((v, j) => lines(v, widths[j] - 4, 4));
    let cursor = 0;
    const count = Math.max(...parts.map((p) => p.length));
    do {
      let available = Math.floor((y - 65 - 5) / 5);
      if (available < 7) {
        start();
        tableHeader();
        available = Math.floor((y - 65 - 5) / 5);
      }
      const take = Math.min(count - cursor, available);
      const height = Math.max(36, take * 5 + 5);
      row(
        parts.map((p, col) => col === 0 && cursor > 0 ? `${i + 1} (cont.)` : p.slice(cursor, cursor + take).join('\n')),
        widths,
        height,
        false,
        4,
      );
      cursor += take;
    } while (cursor < count);
  }
  page.drawText('(Ver anexos mantenimiento del equipo)', {
    x: 55,
    y: Math.max(45, y - 12),
    size: 4,
    font,
  });
  pdf.setTitle(`Hoja de vida ${clean(d.placa)}`);
  pdf.setCreationDate(new Date(datos.capturadaEn));
  pdf.setModificationDate(new Date(datos.capturadaEn));
  return pdf.save({ useObjectStreams: false });
}
