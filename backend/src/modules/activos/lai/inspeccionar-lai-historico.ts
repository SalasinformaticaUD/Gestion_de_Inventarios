import { BadRequestException } from '@nestjs/common';
import { Workbook } from 'exceljs';
import { LectorXlsxService } from '../../../platform/importaciones/lector-xlsx.service';
import { interpretarFechaLai } from './fecha-lai-historico';

export const HOJA_LAI = 'GIF-PR-003-FR-004';
export const VERSION_LAI_HISTORICO = '306-1.1';
export const COLUMNAS_LAI = { placa: 'A', serie: 'B', descripcion: 'C', nombre: 'D', marcaModelo: 'E', estado: 'F', funcionario: 'G', fisico: 'H', arka: 'I', erp: 'J', observaciones: 'K' } as const;
/** Metadata tipada/combinas no publicada por FilaFuente: se inspecciona una vez por archivo. */
export async function inspeccionarLai(contenido: Buffer, formatoTexto?: 'DD/MM/YYYY') {
  // Reutiliza límites ZIP/filas/columnas y tratamiento pasivo de fórmulas de Plataforma.
  try { await new LectorXlsxService().extraerEnProceso(contenido); }
  catch (error) {
    // Bug del lector compartido: MergeValue.text sobre maestro null del original 306.
    // La validación ZIP ya terminó; no se omiten errores de límites, fórmulas o ZIP.
    if (!(error instanceof TypeError) || !error.stack?.includes('MergeValue.toString')) throw error;
  }
  const w = new Workbook(); await w.xlsx.load(contenido as unknown as Parameters<Workbook['xlsx']['load']>[0]);
  const s = w.getWorksheet(HOJA_LAI);
  if (!s || !s.getCell('D1').text.includes('LEVANTAMIENTO') || s.getCell('E3').text.trim() !== 'Versión: 1.1' ||
    s.getCell('E147').text.trim() !== 'Actualizado:' || !s.getCell('E145').text.startsWith('Profesional de Laboratorio:') ||
    !s.getCell('A147').text.includes('certifican que los bienes se encuentran') ||
    s.getCell('A15').text.trim() !== 'Placa UD' || s.getCell('B15').text.trim() !== 'Serial' ||
    s.getCell('A77').text.trim() !== 'Placa UD' || s.getCell('A133').text.trim() !== 'Placa UD') {
    throw new BadRequestException({ codigo: 'CONTEXTO_PLANTILLA_LAI_NO_RECONOCIDO' });
  }
  const celda = s.getCell('F147'); const origen = celda.master.address;
  // Una combinación que contiene a la vez etiqueta y valor no se supone equivalente.
  if (origen === s.getCell('E147').master.address) throw new BadRequestException({ codigo: 'MAPEO_FECHA_LAI_COMBINADA_INVALIDO' });
  const fecha = interpretarFechaLai(celda.type === 6 ? `=${celda.formula}` : celda.value, !!w.properties.date1904, formatoTexto);
  // Copia de lectura, sin alterar el original: valores escalares y coordenadas iguales,
  // sin combinadas vacías, enlaces, imágenes, macros ni ejecución de fórmulas.
  const copia = new Workbook(); copia.properties.date1904 = !!w.properties.date1904;
  for (const hoja of w.worksheets) {
    const destino = copia.addWorksheet(hoja.name);
    hoja.eachRow((row) => row.eachCell((cell) => {
      const c = cell.master;
      if (c.value === null || c.value === undefined) return;
      const valor = c.type === 6 ? `=${c.formula}` : c.value;
      destino.getCell(cell.address).value = valor instanceof Date || ['string', 'number', 'boolean'].includes(typeof valor) ? valor as string | number | boolean | Date : c.text;
      if (valor instanceof Date) destino.getCell(cell.address).numFmt = 'yyyy-mm-dd';
    }));
  }
  const contenidoNormalizado = Buffer.from(await copia.xlsx.writeBuffer());
  const filas = await new LectorXlsxService().extraerEnProceso(contenidoNormalizado);
  return { filas, contenidoNormalizado, metadata: {
    versionPlantilla: VERSION_LAI_HISTORICO, hoja: HOJA_LAI,
    fechaFuente: { ...fecha, rangoInspeccionado: 'E147:F147', etiqueta: s.getCell('E147').text, celda: origen, combinada: celda.isMerged, date1904: !!w.properties.date1904 },
    aprobacionPlantilla: { celda: 'D3', original: s.getCell('D3').text },
    personasOrigen: { funcionario: s.getCell('D5').text, revisor: s.getCell('D11').text, profesional: s.getCell('E145').text },
    espacioOrigen: { nombre: s.getCell('D9').text, codigo: s.getCell('D10').text },
    certificacionFisica: { celda: 'A147', original: s.getCell('A147').text },
  } };
}
export function esFilaLai(fila: number) { return (fila >= 17 && fila <= 75) || (fila >= 79 && fila <= 131) || (fila >= 135 && fila <= 138); }
