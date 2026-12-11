import { BadRequestException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { FilaFuente, ValidacionFila } from './importaciones.contract';
export interface HojaMapeada { nombre: string; filaEncabezado: number; columnas: Record<string,string> }
export function hojasMapeadas(opciones: Prisma.JsonValue, campos: readonly string[], obligatorios: readonly string[]): HojaMapeada[] {
  const error = () => new BadRequestException({ codigo: 'MAPEO_IMPORTACION_INVALIDO' });
  if (!opciones || typeof opciones !== 'object' || Array.isArray(opciones)) throw error();
  const hojas = opciones.hojas;
  if (!Array.isArray(hojas) || !hojas.length || hojas.length > 20) throw error();
  for (const valor of hojas) {
    const h = valor as unknown as HojaMapeada;
    if (!h || typeof h.nombre !== 'string' || !h.nombre.trim() || !Number.isSafeInteger(h.filaEncabezado) || h.filaEncabezado < 1 || !h.columnas || typeof h.columnas !== 'object' || Array.isArray(h.columnas)) throw error();
    const columnas = Object.values(h.columnas);
    if (obligatorios.some(c => !h.columnas[c]) || Object.keys(h.columnas).some(c => !campos.includes(c)) || columnas.some(c => typeof c !== 'string' || !/^[A-Z]{1,2}$/.test(c)) || new Set(columnas).size !== columnas.length) throw error();
  }
  const resultado = hojas as unknown as HojaMapeada[];
  if (new Set(resultado.map(h => h.nombre)).size !== resultado.length) throw error();
  return resultado;
}
export function extraerMapeada(fila: FilaFuente, hojas: HojaMapeada[]): Record<string,string> | null {
  const hoja = hojas.find(h => h.nombre === fila.hoja);
  if (!hoja || fila.fila <= hoja.filaEncabezado) return null;
  const valores: Record<string,string> = {};
  for (const [campo,columna] of Object.entries(hoja.columnas)) {
    const valor = fila.valores[columna];
    if (valor !== undefined && typeof valor !== 'string') throw new BadRequestException({ codigo: 'TIPO_CELDA_INVALIDO' });
    valores[campo] = typeof valor === 'string' ? valor.trim() : '';
    if (valores[campo].startsWith('=')) throw new BadRequestException({ codigo: 'FORMULA_REQUIERE_REVISION' });
  }
  return valores;
}
export async function prepararMapeadas(filas: readonly FilaFuente[], validar: (fila: FilaFuente) => Promise<ValidacionFila>, clave: (v: ValidacionFila) => string | null) {
  const resultado = new Map<string,ValidacionFila>(); const grupos = new Map<string,ValidacionFila[]>();
  for (const fila of filas) {
    const validacion = await validar(fila); resultado.set(JSON.stringify([fila.hoja,fila.fila]),validacion);
    const identidad = clave(validacion);
    if (identidad && validacion.clasificacion === 'LISTA') grupos.set(identidad,[...(grupos.get(identidad) ?? []),validacion]);
  }
  for (const grupo of grupos.values()) if (grupo.length > 1) for (const v of grupo) { v.clasificacion='DUPLICADA'; v.motivos.push('IDENTIDAD_REPETIDA_EN_ARCHIVO'); }
  return resultado;
}
export const filaNoMapeada = (): ValidacionFila => ({ clasificacion: 'NO_RECONOCIDA', motivos: ['ENCABEZADO_O_HOJA_SIN_MAPEO'], valoresNormalizados: {} });
