import { BadRequestException } from '@nestjs/common';
import JSZip from 'jszip';
import { DOMParser } from '@xmldom/xmldom';
export async function leerSolicitudTraspaso(contenido: Buffer) {
  if (contenido.length > 10_000_000) throw new BadRequestException({ codigo: 'SOLICITUD_DEMASIADO_GRANDE' });
  const zip = await JSZip.loadAsync(contenido); const entradas = Object.values(zip.files);
  const tamanos = entradas.map(e => (e as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0);
  if (entradas.length > 1000 || tamanos.some(t => t > 10_000_000) || tamanos.reduce((a,b) => a+b,0) > 30_000_000) throw new BadRequestException({ codigo: 'DOCX_LIMITES_EXCEDIDOS' });
  const xml = await zip.file('word/document.xml')?.async('string');
  if (!xml || /<!DOCTYPE|<!ENTITY/i.test(xml)) throw new BadRequestException({ codigo: 'DOCX_INVALIDO' });
  const doc = new DOMParser({ onError: () => { throw new BadRequestException({ codigo: 'XML_INVALIDO' }); } }).parseFromString(xml, 'text/xml');
  const textos = (n: { getElementsByTagName(name: string): ArrayLike<{ textContent: string | null }> }) => Array.from(n.getElementsByTagName('w:t')).map(t => t.textContent ?? '').join('');
  const tablas = Array.from(doc.getElementsByTagName('w:tbl')).map(t => Array.from(t.getElementsByTagName('w:tr')).map(r => Array.from(r.getElementsByTagName('w:tc')).map(textos)));
  const tabla = tablas.findIndex(t => t.some(r => /PLACA/i.test(r.join(' ')) && /DESCRIPCI[ÓO]N/i.test(r.join(' '))));
  const bienes = tabla < 0 ? [] : tablas[tabla].flatMap((r, i) => /^\d+$/.test(r[0]?.trim() ?? '') ? [{ tabla: tabla + 1, fila: i + 1, item: r[0], placaOriginal: r[1]?.trim() ?? '', descripcion: r[2] ?? '', sede: r[3] ?? '', dependencia: r[4] ?? '' }] : []);
  const cuerpo = Array.from(doc.getElementsByTagName('w:p')).map(textos).join('\n');
  const fechaSolicitudOriginal = /FECHA DE SOLICITUD\s*:\s*([^\n]+)/i.exec(cuerpo)?.[1]?.trim() ?? null;
  const personasLiterales = tablas.flat().flat().filter(t => /NOMBRES Y APELLIDOS|IDENTIFICACI[ÓO]N|CORREO ELECTR[ÓO]NICO|CARGO:/i.test(t));
  return { formato: 'GIF-PR-005-FR-008', clasificacion: 'CANDIDATO_TRASPASO_RESPONSABILIDAD', fechaSolicitudOriginal,
    fechaEfectiva: null, fechaAprobacionPlantilla: null, personasLiterales, bienes,
    faltantes: ['EVIDENCIA_FIRMADA_VERIFICADA', 'FECHA_EFECTIVA_CONFIRMADA', 'RESPONSABLE_ENTREGA_VERIFICADO', 'RESPONSABLE_RECIBE_VERIFICADO', ...(bienes.length ? [] : ['TABLA_BIENES_NO_RECONOCIDA'])] };
}
