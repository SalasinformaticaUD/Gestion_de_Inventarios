import { Workbook } from 'exceljs';
import { RenderizadorLaiService, type InstantaneaLai } from './renderizador-lai.service';
import { parsearSolicitudLai } from './generaciones-lai.dto';

const aulaId = '11111111-1111-4111-8111-111111111111';
const solicitud = parsearSolicitudLai({ aulaId, fechaCorte: '2026-11-04T12:00:00Z', claveIdempotencia: 'ejemplo' });
function datos(cantidad: number): InstantaneaLai {
  return { aulaNombre: 'Aula de prueba', capturadaEn: '2026-11-04T12:00:00Z',
    elementosIncluidos: Array.from({ length: cantidad }, (_, i) => ({ id: `id-no-imprimir-${i}`, nombreOperativo: `Equipo ${i}` })),
    previsualizacion: { aulaId, fechaCorte: solicitud.fechaCorte, advertencias: [], filas: Array.from({ length: cantidad }, (_, i) => ({
      numero: i + 1, placa: { valor: i === 0 ? '' : `000${i}`, fuente: 'ELEMENTO' },
      descripcion: { valor: `  Descripción oficial literal ${i}  `, fuente: 'INVENTARIO_OFICIAL' },
      profesorResponsable: { valor: i === 0 ? '' : 'Responsable real', fuente: 'RESPONSABILIDAD_CONFIRMADA' }, estadoResponsabilidad: 'CONFIRMADO' as never,
    })) } };
}
async function abrir(instante: InstantaneaLai, entrada = solicitud) {
  const buffer = await new RenderizadorLaiService().renderizarEnProceso(instante, entrada);
  const libro = new Workbook(); await libro.xlsx.load(buffer as unknown as Parameters<Workbook['xlsx']['load']>[0]);
  return { libro, hoja: libro.getWorksheet('GIF-PR-003-FR-004')!, buffer };
}

describe('Renderizador del LAI de referencia', () => {
  it.each([0, 3, 160])('genera un XLSX legible con %i elementos, sin datos del ejemplo ni ID interno', async (cantidad) => {
    const { libro, hoja } = await abrir(datos(cantidad));
    const valores: unknown[] = [];
    for (const pagina of libro.worksheets) pagina.eachRow((fila) => fila.eachCell((celda) => valores.push(celda.value)));
    const texto = JSON.stringify(valores);
    expect(texto).not.toMatch(/id-no-imprimir|Edilberto|79753365|1013104468|MXL302|#VALUE!|#REF!|#N\/A/);
    expect(libro.worksheets.map((pagina) => pagina.name)).toEqual(['GIF-PR-003-FR-004', 'Mobiliario', 'Hoja1', 'HV', 'DATOS']);
    expect(hoja.getCell('D9').value).toBe('Aula de prueba');
    expect(hoja.getCell('D5').value).toBe('');
    expect(hoja.getCell('D1').text).toContain('LEVANTAMIENTO');
    expect(hoja.getCell('E3').text).toContain('1.1');
    expect(hoja.pageSetup.orientation).toBe('landscape');
    expect(hoja.pageSetup.fitToWidth).toBe(1);
    expect(hoja.pageSetup.printArea).toMatch(/^A1:K\d+$/);
    expect(hoja.model.merges).toContain('F1:G3');
    expect(hoja.getImages()).toHaveLength(2);
    const descripciones: string[] = [];
    hoja.eachRow((fila) => { if (fila.getCell(3).text.startsWith('  Descripción oficial')) descripciones.push(fila.getCell(3).text); });
    expect(descripciones).toEqual(datos(cantidad).previsualizacion.filas.map((fila) => fila.descripcion.valor));
  });

  it('usa las tres secciones explícitas, campos vacíos y firmas sin suplantarlas', async () => {
    const instante = datos(3);
    const entrada = { ...solicitud, administrativos: { revisorNombre: 'Revisor real', profesionalNombre: 'Profesional real', coordinadorDocumento: 'Documento explícito' },
      secciones: [{ elementoId: instante.elementosIncluidos[0].id, seccion: 'EQUIPOS' as const }, { elementoId: instante.elementosIncluidos[1].id, seccion: 'MOBILIARIO' as const }] };
    const { hoja } = await abrir(instante, entrada);
    expect(hoja.getCell('C17').value).toBe('  Descripción oficial literal 0  ');
    expect(hoja.getCell('A17').value).toBe(''); expect(hoja.getCell('G17').value).toBe('');
    for (const col of ['B', 'E', 'F', 'H', 'I', 'J', 'K']) expect(hoja.getCell(`${col}17`).value).toBe('');
    expect(hoja.getCell('D11').value).toBe('Revisor real');
    const encontrados: string[] = []; hoja.eachRow((fila) => fila.eachCell((celda) => encontrados.push(celda.text)));
    expect(encontrados).toContain('Profesional real'); expect(encontrados).toContain('Documento explícito');
  });

  it('conserva descripciones extensas mediante continuaciones sin truncar ni repetir placa', async () => {
    const instante = datos(2); const descripcion = ('Texto literal extenso con saltos\n').repeat(130);
    instante.previsualizacion = { ...instante.previsualizacion, filas: [{ ...instante.previsualizacion.filas[1], descripcion: { valor: descripcion, fuente: 'INVENTARIO_OFICIAL' } }] };
    instante.elementosIncluidos = [instante.elementosIncluidos[1]];
    const { hoja } = await abrir(instante);
    let reconstruido = ''; let placas = 0;
    hoja.eachRow((fila) => {
      const texto = fila.getCell(3).text;
      if (texto.startsWith('Texto literal') || texto.startsWith('\n')) reconstruido += texto;
      if (fila.getCell(1).text === '0001') placas++;
      expect(fila.height ?? 0).toBeLessThanOrEqual(409.5);
    });
    expect(reconstruido).toBe(descripcion); expect(placas).toBe(1);
  });

  it('no convierte texto de datos en fórmulas ejecutables', async () => {
    const instante = datos(1); instante.previsualizacion = { ...instante.previsualizacion, filas: [{ ...instante.previsualizacion.filas[0], descripcion: { valor: '=HYPERLINK("https://ejemplo.test")', fuente: 'INVENTARIO_OFICIAL' } }] };
    const { hoja } = await abrir(instante); const encontrados: unknown[] = [];
    hoja.eachRow((fila) => fila.eachCell((celda) => encontrados.push(celda.value)));
    expect(encontrados).toContain('=HYPERLINK("https://ejemplo.test")');
    expect(encontrados.some((v) => typeof v === 'object' && v !== null && 'formula' in v)).toBe(false);
  });

  it('valida parámetros explícitos y rechaza campos/identidades no admitidos', () => {
    expect(() => parsearSolicitudLai({ ...solicitud, actorId: 'otro' })).toThrow();
    expect(() => parsearSolicitudLai({ ...solicitud, fechaCorte: 'sin-fecha' })).toThrow();
    expect(() => parsearSolicitudLai({ ...solicitud, administrativos: { firmaBinaria: 'inventada' } })).toThrow();
    expect(() => parsearSolicitudLai({ ...solicitud, secciones: [{ elementoId: aulaId, seccion: 'OTRA' }] })).toThrow();
  });
});
