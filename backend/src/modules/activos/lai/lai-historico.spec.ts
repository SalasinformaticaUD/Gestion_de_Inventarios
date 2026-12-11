import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Workbook } from 'exceljs';
import { interpretarFechaLai } from './fecha-lai-historico';
import { esFilaLai, HOJA_LAI, inspeccionarLai } from './inspeccionar-lai-historico';
import { planUbicacionHistorica, type PeriodoUbicacion } from './plan-ubicacion-historica';

describe('Fecha y contexto institucional LAI 306', () => {
  const original = () => readFile(join(__dirname, 'plantillas/lai-306-referencia.xlsx'));
  it('lee E147/F147 reales, separa aprobación y conserva celda/serial/personas de origen', async () => {
    const { metadata } = await inspeccionarLai(await original());
    expect(metadata.fechaFuente).toMatchObject({ etiqueta: 'Actualizado:', celda: 'F147', combinada: false, original: 46218, fecha: '2026-07-15', tipo: 'EXCEL', problema: null });
    expect(metadata.aprobacionPlantilla.original).toContain('14/04/2025');
    expect(metadata.hoja).toBe(HOJA_LAI); expect(metadata.personasOrigen.profesional).toContain('Profesional de Laboratorio:');
  });
  it.each([['2026-07-15', '2026-07-15'], ['15/07/2026', '2026-07-15'], [46218, '2026-07-15']] as const)('interpreta fecha fuente %s', (valor, fecha) => expect(interpretarFechaLai(valor)).toMatchObject({ fecha, problema: null }));
  it.each([null, '', '31/02/2026', '07/08/2026', '=TODAY()', 60, Number.NaN])('detiene fecha vacía, inválida, ambigua o calculada: %s', (valor) => expect(interpretarFechaLai(valor).fecha).toBeNull());
  it('solo interpreta texto ambiguo con formato explícito', () => expect(interpretarFechaLai('07/08/2026', false, 'DD/MM/YYYY').fecha).toBe('2026-08-07'));
  it('no interpreta esas coordenadas en otro contexto de plantilla', async () => {
    const w = new Workbook(); await w.xlsx.load(await original() as never); w.getWorksheet(HOJA_LAI)!.getCell('E145').value = 'Otro campo';
    await expect(inspeccionarLai(Buffer.from(await w.xlsx.writeBuffer()))).rejects.toMatchObject({ response: { codigo: 'CONTEXTO_PLANTILLA_LAI_NO_RECONOCIDO' } });
  });
  it('lee texto y una celda valor combinada conservando el origen', async () => {
    const w = new Workbook(); await w.xlsx.load(await original() as never); const s = w.getWorksheet(HOJA_LAI)!;
    s.mergeCells('F147:G147'); s.getCell('F147').value = '2026-07-15';
    expect((await inspeccionarLai(Buffer.from(await w.xlsx.writeBuffer()))).metadata.fechaFuente).toMatchObject({ original: '2026-07-15', celda: 'F147', combinada: true, fecha: '2026-07-15' });
  });
  it('no convierte aprobación en fecha cuando actualización está vacía', async () => {
    const w = new Workbook(); await w.xlsx.load(await original() as never); w.getWorksheet(HOJA_LAI)!.getCell('F147').value = null;
    const { metadata } = await inspeccionarLai(Buffer.from(await w.xlsx.writeBuffer()));
    expect(metadata.fechaFuente).toMatchObject({ fecha: null, problema: 'FECHA_ACTUALIZACION_VACIA' });
    expect(metadata.aprobacionPlantilla.original).toContain('14/04/2025');
  });
  it('solo toma secciones de filas de datos de la versión inspeccionada', () => {
    expect([16, 76, 77, 78, 132, 133, 134, 139, 147].some(esFilaLai)).toBe(false);
    expect([17, 75, 79, 131, 135, 138].every(esFilaLai)).toBe(true);
  });
});
describe('Plan temporal: conserva historia posterior e intervalos [desde,hasta)', () => {
  const fecha = new Date('2026-07-15T05:00:00Z'); const posterior = new Date('2026-10-01T00:00:00Z');
  const entrada = (periodos: PeriodoUbicacion[] = []) => ({ ubicacionId: 'aula-A', fecha, vigenteDesde: posterior, vigenteHasta: null,
    ubicacionActualId: periodos.length ? periodos.at(-1)!.ubicacionId : null, estadoUbicacion: 'EN_UBICACION', periodos, posteriores: [] });
  it('inserta antes de la primera asignación sin mover la ubicación actual', () => {
    const p = { id: 'posterior', ubicacionId: 'aula-B', vigenteDesde: posterior, vigenteHasta: null };
    expect(planUbicacionHistorica(entrada([p]))).toMatchObject({ permitido: true, operacion: 'INSERTAR', hasta: posterior, cambiaActual: false, ampliarExistenciaDesde: true });
    expect(p.vigenteDesde).toBe(posterior);
  });
  it('una verificación posterior acorta únicamente el nuevo antecedente', () => {
    const e = entrada(); const verificacion = new Date('2026-08-01');
    expect(planUbicacionHistorica({ ...e, posteriores: [{ id: 'v', fuente: 'VERIFICACION', fecha: verificacion, ubicacionId: 'aula-B' }] })).toMatchObject({ hasta: verificacion, cambiaActual: false });
  });
  it('una asignación coincidente se corrobora sin duplicar períodos', () => {
    expect(planUbicacionHistorica(entrada([{ id: 'igual', ubicacionId: 'aula-A', vigenteDesde: fecha, vigenteHasta: null }]))).toMatchObject({ permitido: true, operacion: 'CORROBORAR', asignacionId: 'igual', cambiaActual: false });
  });
  it('una discrepancia conserva ambas ubicaciones para revisión sin cortar el período', () => {
    const p = { id: 'existente', ubicacionId: 'aula-B', vigenteDesde: new Date('2026-01-01'), vigenteHasta: null };
    expect(planUbicacionHistorica(entrada([p]))).toMatchObject({ permitido: false, motivo: 'UBICACION_HISTORICA_DISCREPANTE', existente: p, propuesta: { ubicacionId: 'aula-A', fecha } });
  });
  it('completa ubicación actual nula solo sin hechos posteriores ni tránsito', () => expect(planUbicacionHistorica(entrada())).toMatchObject({ permitido: true, cambiaActual: true, hasta: null }));
  it.each(['EN_TRANSITO', 'CON_NOVEDAD_DE_TRASLADO'])('no resuelve %s desde una fuente histórica', (estadoUbicacion) => expect(planUbicacionHistorica({ ...entrada(), estadoUbicacion })).toMatchObject({ permitido: false }));
  it('no reactiva ni incorpora existencia posterior a baja', () => expect(planUbicacionHistorica({ ...entrada(), vigenteHasta: new Date('2026-06-01') })).toMatchObject({ permitido: false, motivo: 'LAI_POSTERIOR_A_BAJA' }));
  it('el intervalo termina en el límite anterior a baja sin reactivar el elemento', () => {
    const fin = new Date('2026-08-01'); expect(planUbicacionHistorica({ ...entrada(), vigenteHasta: fin })).toMatchObject({ permitido: true, hasta: fin, cambiaActual: false });
  });
  it('rechaza empate con otro hecho físico', () => expect(planUbicacionHistorica({ ...entrada(), posteriores: [{ id: 'v', fecha, fuente: 'VERIFICACION' }] })).toMatchObject({ permitido: false, motivo: 'HECHOS_FISICOS_EN_MISMO_INSTANTE' }));
  it('rechaza historia ya solapada en vez de reparar por suposición', () => expect(planUbicacionHistorica(entrada([
    { id: '1', ubicacionId: 'aula-A', vigenteDesde: fecha, vigenteHasta: null }, { id: '2', ubicacionId: 'aula-A', vigenteDesde: fecha, vigenteHasta: null },
  ]))).toMatchObject({ permitido: false, motivo: 'HISTORIA_UBICACION_INCONSISTENTE' }));
});
