export interface FechaLai {
  original: string | number | null;
  tipo: 'EXCEL' | 'TEXTO' | 'VACIA' | 'FORMULA';
  fecha: string | null;
  problema: string | null;
}
function diaValido(ano: number, mes: number, dia: number): string | null {
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  return ano >= 1900 && ano <= 9999 && d.getUTCFullYear() === ano && d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia ? d.toISOString().slice(0, 10) : null;
}
/** No usa Date.parse para cadenas locales ni interpreta fórmulas/cache como fecha. */
export function interpretarFechaLai(valor: unknown, date1904 = false, formatoTexto?: 'DD/MM/YYYY'): FechaLai {
  if (valor === null || valor === undefined || valor === '') return { original: null, tipo: 'VACIA', fecha: null, problema: 'FECHA_ACTUALIZACION_VACIA' };
  if (valor instanceof Date || typeof valor === 'number') {
    const base = Date.UTC(date1904 ? 1904 : 1899, date1904 ? 0 : 11, date1904 ? 1 : 30);
    const serial = valor instanceof Date ? (valor.getTime() - base) / 86400000 : valor;
    const d = new Date(base + serial * 86400000);
    const fecha = Number.isFinite(serial) && serial >= 1 && !(serial === 60 && !date1904) && !Number.isNaN(d.getTime())
      ? diaValido(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()) : null;
    return { original: Number.isFinite(serial) ? serial : String(valor), tipo: 'EXCEL', fecha, problema: fecha ? null : 'FECHA_EXCEL_INVALIDA' };
  }
  const original = typeof valor === 'string' ? valor : JSON.stringify(valor); const texto = original.trim();
  if (!texto) return { original, tipo: 'VACIA', fecha: null, problema: 'FECHA_ACTUALIZACION_VACIA' };
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  const local = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(texto);
  let problema = 'FECHA_ACTUALIZACION_INVALIDA'; let fecha: string | null = null;
  if (iso) fecha = diaValido(+iso[1], +iso[2], +iso[3]);
  else if (local) {
    if (+local[1] <= 12 && +local[2] <= 12 && formatoTexto !== 'DD/MM/YYYY') problema = 'FECHA_TEXTO_AMBIGUA';
    else fecha = diaValido(+local[3], +local[2], +local[1]);
  }
  return { original, tipo: texto.startsWith('=') ? 'FORMULA' : 'TEXTO', fecha, problema: fecha ? null : problema };
}
