import { join } from 'node:path';
import { ejecutarWorker } from '../jobs/ejecutar-worker';
import { BadRequestException, Injectable } from '@nestjs/common';
import { Workbook } from 'exceljs';
import type { FilaFuente } from './importaciones.contract';

@Injectable()
export class LectorXlsxService {
  extraer(contenido: Buffer, signal?: AbortSignal): Promise<FilaFuente[]> {
    return ejecutarWorker(join(__dirname, 'lector-xlsx.worker.js'), { contenido }, signal);
  }
  async extraerEnProceso(contenido: Buffer): Promise<FilaFuente[]> {
    this.validarZip(contenido);
    const workbook = new Workbook();
    try { await workbook.xlsx.load(contenido as unknown as Parameters<Workbook['xlsx']['load']>[0]); }
    catch { throw new BadRequestException({ codigo: 'XLSX_INVALIDO' }); }
    if (workbook.worksheets.length > 20) throw new BadRequestException({ codigo: 'DEMASIADAS_HOJAS' });
    const filas: FilaFuente[] = [];
    for (const sheet of workbook.worksheets) {
      if (sheet.actualColumnCount > 200 || sheet.columnCount > 200) throw new BadRequestException({ codigo: 'DEMASIADAS_COLUMNAS' });
      sheet.eachRow((row, numero) => {
        if (filas.length >= 10_000) throw new BadRequestException({ codigo: 'DEMASIADAS_FILAS' });
        const valores: Record<string, string> = {};
        row.eachCell((cell) => {
          // La fórmula se conserva como texto de origen; nunca se ejecuta ni se sigue un enlace.
          const texto = cell.type === 6 ? `=${cell.formula}` : cell.text;
          if (texto.length > 10_000) throw new BadRequestException({ codigo: 'CELDA_DEMASIADO_LARGA' });
          valores[cell.address.replace(/\d+$/, '')] = texto;
        });
        filas.push({ hoja: sheet.name, fila: numero, valores });
      });
    }
    if (!filas.length) throw new BadRequestException({ codigo: 'XLSX_SIN_FILAS' });
    return filas;
  }

  private validarZip(buffer: Buffer): void {
    // Limita el tamaño declarado descomprimido antes de cargar las estructuras de ExcelJS.
    let fin = -1;
    for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65_557); i--) {
      if (buffer.readUInt32LE(i) === 0x06054b50 && i + 22 + buffer.readUInt16LE(i + 20) === buffer.length) { fin = i; break; }
    }
    if (fin < 0) throw new BadRequestException({ codigo: 'XLSX_ZIP_INVALIDO' });
    const entradas = buffer.readUInt16LE(fin + 10);
    let offset = buffer.readUInt32LE(fin + 16);
    let total = 0;
    if (entradas > 2_000 || buffer.readUInt16LE(fin + 4) !== 0 || buffer.readUInt16LE(fin + 6) !== 0) throw new BadRequestException({ codigo: 'XLSX_ZIP_NO_ADMITIDO' });
    for (let i = 0; i < entradas; i++) {
      if (offset + 46 > fin || buffer.readUInt32LE(offset) !== 0x02014b50) throw new BadRequestException({ codigo: 'XLSX_ZIP_INVALIDO' });
      total += buffer.readUInt32LE(offset + 24);
      if (total > 64 * 1024 * 1024) throw new BadRequestException({ codigo: 'XLSX_DESCOMPRIMIDO_DEMASIADO_GRANDE' });
      offset += 46 + buffer.readUInt16LE(offset + 28) + buffer.readUInt16LE(offset + 30) + buffer.readUInt16LE(offset + 32);
    }
    if (offset > fin) throw new BadRequestException({ codigo: 'XLSX_ZIP_INVALIDO' });
  }
}
