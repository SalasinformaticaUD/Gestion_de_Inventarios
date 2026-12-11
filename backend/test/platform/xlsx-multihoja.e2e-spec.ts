import { Workbook } from 'exceljs';
import { LectorXlsxService } from '../../src/platform/importaciones/lector-xlsx.service';
describe('XLSX real con varias hojas y encabezados desplazados', () => {
  it('preserva nombres, coordenadas, huecos y placa literal', async () => {
    const libro = new Workbook();
    const a = libro.addWorksheet('Inventario A');
    a.getCell('B2').value = 'Título';
    a.getCell('C5').value = 'Placa';
    a.getCell('C6').value = '00123';
    const b = libro.addWorksheet('Mantenimiento');
    b.getCell('A4').value = 'Descripción';
    b.getCell('D8').value = 'Revisión';
    const filas = await new LectorXlsxService().extraerEnProceso(Buffer.from(await libro.xlsx.writeBuffer()));
    expect(filas).toHaveLength(5);
    expect(filas).toContainEqual({ hoja: 'Inventario A', fila: 6, valores: { C: '00123' } });
    expect(filas).toContainEqual({ hoja: 'Mantenimiento', fila: 8, valores: { D: 'Revisión' } });
  });
});
