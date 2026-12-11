import { BadRequestException } from '@nestjs/common';
import JSZip from 'jszip';

/** Rechaza ZIP64, rutas ajenas, entradas cifradas y expansión desproporcionada antes de descomprimir. */
export async function abrirOffice(contenido: Buffer, formato: 'DOCX' | 'XLSX'): Promise<JSZip> {
  let fin = -1;
  for (let i = contenido.length - 22; i >= Math.max(0, contenido.length - 65557); i--) {
    if (contenido.readUInt32LE(i) === 0x06054b50 && i + 22 + contenido.readUInt16LE(i + 20) === contenido.length) { fin = i; break; }
  }
  const error = () => new BadRequestException({ codigo: 'PAQUETE_OFFICE_INVALIDO' });
  if (fin < 0 || contenido.readUInt16LE(fin + 4) || contenido.readUInt16LE(fin + 6)) throw error();
  const cantidad = contenido.readUInt16LE(fin + 10);
  let offset = contenido.readUInt32LE(fin + 16); let total = 0;
  if (cantidad > 2000 || cantidad === 0 || contenido.readUInt32LE(fin + 12) === 0xffffffff) throw error();
  for (let i = 0; i < cantidad; i++) {
    if (offset + 46 > fin || contenido.readUInt32LE(offset) !== 0x02014b50 || (contenido.readUInt16LE(offset + 8) & 1)) throw error();
    const tamano = contenido.readUInt32LE(offset + 24);
    const nombre = contenido.subarray(offset + 46, offset + 46 + contenido.readUInt16LE(offset + 28)).toString('utf8');
    total += tamano;
    if (tamano === 0xffffffff || total > 64 * 1024 * 1024 || nombre.includes('..') || nombre.startsWith('/') || nombre.includes('\\') || /vbaProject|embeddings\//i.test(nombre)) throw error();
    offset += 46 + contenido.readUInt16LE(offset + 28) + contenido.readUInt16LE(offset + 30) + contenido.readUInt16LE(offset + 32);
  }
  if (offset > fin) throw error();
  let zip: JSZip;
  try { zip = await JSZip.loadAsync(contenido, { checkCRC32: true }); } catch { throw error(); }
  if (!zip.file('[Content_Types].xml') || !zip.file(formato === 'DOCX' ? 'word/document.xml' : 'xl/workbook.xml')) throw error();
  for (const nombre of Object.keys(zip.files).filter(n => n.endsWith('.rels'))) {
    const xml = await zip.files[nombre].async('string');
    if (/TargetMode\s*=\s*["']External/i.test(xml)) throw new BadRequestException({ codigo: 'PLANTILLA_RELACION_EXTERNA_NO_ADMITIDA' });
  }
  if (formato === 'DOCX') {
    for (const nombre of Object.keys(zip.files).filter(n => /^word\/.*\.xml$/.test(n))) {
      const xml = await zip.files[nombre].async('string');
      if (/\{\{\s*@/.test(xml.replace(/<[^>]+>/g, '')) || /\b(DDEAUTO|INCLUDETEXT|INCLUDEPICTURE)\b/i.test(xml)) throw new BadRequestException({ codigo: 'PLANTILLA_CONTENIDO_ACTIVO_NO_ADMITIDO' });
    }
  }
  return zip;
}

