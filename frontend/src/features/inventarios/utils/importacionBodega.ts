import { CAMPOS_BODEGA, type MapeoBodega, type RegistroBodega, type TrabajoBodega } from '../api/importacionBodegaApi';
import { InventariosApiError } from '../api/inventariosApi';

export function validarMapeoBodega(mapeo: MapeoBodega): MapeoBodega {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(mapeo.categoriaId)) throw new Error('Seleccione una categoría existente.');
  if (!mapeo.hojas.length || mapeo.hojas.length > 20) throw new Error('Declare entre una y veinte hojas.');
  const hojas = mapeo.hojas.map((hoja) => {
    if (!hoja.nombre.trim() || !Number.isSafeInteger(hoja.filaEncabezado) || hoja.filaEncabezado < 1) throw new Error('Indique el nombre exacto de la hoja y su fila de encabezado.');
    const columnas = Object.fromEntries(CAMPOS_BODEGA.flatMap((campo) => {
      const columna = hoja.columnas[campo]?.trim().toUpperCase();
      if (!columna && campo === 'marca') return [];
      if (!columna || !/^[A-Z]{1,2}$/.test(columna)) throw new Error(`Indique una columna válida para ${campo}.`);
      return [[campo, columna]];
    }));
    if (new Set(Object.values(columnas)).size !== Object.keys(columnas).length) throw new Error('Una columna no puede representar dos campos.');
    return { nombre: hoja.nombre.trim(), filaEncabezado: hoja.filaEncabezado, columnas };
  });
  if (new Set(hojas.map((hoja) => hoja.nombre)).size !== hojas.length) throw new Error('No repita el nombre de una hoja.');
  return { categoriaId: mapeo.categoriaId, hojas };
}
export function validarArchivoBodega(archivo: Pick<File, 'name' | 'size'> | null) {
  if (!archivo || !/\.xlsx$/i.test(archivo.name) || archivo.size < 1 || archivo.size > 10 * 1024 * 1024) throw new Error('Seleccione un XLSX no vacío de hasta 10 MB.');
}
export function puedeConfirmar(registro: RegistroBodega) { return !registro.consolidadoEn && registro.clasificacion === 'LISTA'; }
export function puedeConsolidar(registro: RegistroBodega) { return puedeConfirmar(registro) && registro.decision === 'CONFIRMAR'; }
export function trabajoActivo(trabajo: TrabajoBodega | null) { return trabajo?.estado === 'PENDIENTE' || trabajo?.estado === 'PROCESANDO'; }
export function errorImportacion(error: unknown) {
  if (error instanceof InventariosApiError) {
    const mensaje = error.status === 401 ? 'Inicie sesión en Cosmos para continuar.' : error.status === 403
      ? 'No tiene autorización para esta operación. El staging requiere administración global y propiedad de la importación.' : error.message;
    return `${mensaje} (${error.code})${error.correlationId ? ` · Referencia: ${error.correlationId}` : ''}`;
  }
  return error instanceof Error ? error.message : 'No fue posible completar la operación.';
}
