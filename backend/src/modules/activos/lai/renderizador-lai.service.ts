import { ejecutarWorker } from '../../../platform/jobs/ejecutar-worker';
import { Injectable } from '@nestjs/common';
import { Workbook, type CellValue, type Style } from 'exceljs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import type { PrevisualizacionLai } from '../domain/previsualizar-lai';
import type { SolicitudLai } from './generaciones-lai.dto';

export interface InstantaneaLai {
  previsualizacion: Omit<PrevisualizacionLai, 'fechaCorte'> & { fechaCorte: string };
  aulaNombre: string;
  elementosIncluidos: { id: string; nombreOperativo: string }[];
  capturadaEn: string;
}
export const PLANTILLA_LAI = { tipo: 'LAI', version: '306-referencia-1.1-r1', aprobacionInstitucional: false } as const;

@Injectable()
export class RenderizadorLaiService {
  private readonly ruta = join(__dirname, 'plantillas', 'lai-306-referencia.xlsx');

  async plantilla() {
    const contenido = await readFile(this.ruta);
    return { ...PLANTILLA_LAI, sha256: createHash('sha256').update(contenido).digest('hex') };
  }

  async renderizar(datos: InstantaneaLai, solicitud: SolicitudLai, signal?: AbortSignal): Promise<Buffer> {
    return Buffer.from(await ejecutarWorker<Uint8Array>(join(__dirname, 'renderizador-lai.worker.js'), { datos, solicitud }, signal));
  }
  async renderizarEnProceso(datos: InstantaneaLai, solicitud: SolicitudLai): Promise<Buffer> {
    if (datos.elementosIncluidos.length !== datos.previsualizacion.filas.length) throw new Error('INSTANTANEA_LAI_INCONSISTENTE');
    const libro = new Workbook();
    await libro.xlsx.readFile(this.ruta);
    libro.creator = 'Núcleo de activos y documentos';
    libro.lastModifiedBy = 'Núcleo de activos y documentos';
    libro.created = new Date(datos.capturadaEn); libro.modified = new Date(datos.capturadaEn);
    libro.calcProperties.fullCalcOnLoad = true;
    const hoja = libro.getWorksheet('GIF-PR-003-FR-004')!;
    const combinadas = [...hoja.model.merges];
    const originales = Array.from({ length: 148 }, (_, indice) => {
      const fila = hoja.getRow(indice + 1);
      return { height: fila.height, celdas: Array.from({ length: 11 }, (_v, col) => {
        const celda = fila.getCell(col + 1);
        return { valor: celda.address === celda.master.address ? structuredClone(celda.value) : null, estilo: structuredClone(celda.style) };
      }) };
    });
    for (const combinada of combinadas) hoja.unMergeCells(combinada);
    hoja.eachRow({ includeEmpty: true }, (fila) => fila.eachCell({ includeEmpty: true }, (celda) => { celda.value = null; celda.note = ''; }));
    const mapa = new Map<number, number>();
    let siguiente = 1;
    const copiar = (origen: number, contenido = true): number => {
      const destino = siguiente++; const modelo = originales[origen - 1];
      const fila = hoja.getRow(destino); fila.height = modelo.height;
      modelo.celdas.forEach((celda, indice) => { const nueva = fila.getCell(indice + 1);
        nueva.style = structuredClone(celda.estilo) as Partial<Style>;
        nueva.value = contenido ? celda.valor as CellValue : null;
        nueva.note = '';
      });
      if (contenido) mapa.set(origen, destino);
      return destino;
    };
    for (let fila = 1; fila <= 16; fila++) copiar(fila);
    const secciones = new Map(solicitud.secciones.map((item) => [item.elementoId, item.seccion]));
    if (solicitud.secciones.some((item) => !datos.elementosIncluidos.some((elemento) => elemento.id === item.elementoId))) {
      throw new Error('CLASIFICACION_DE_ELEMENTO_NO_INCLUIDO');
    }
    const grupos = ['EQUIPOS', 'MOBILIARIO', 'EPC'] as const;
    const agrupadas = grupos.map((grupo) => datos.previsualizacion.filas.map((fila, indice) => ({ fila, elemento: datos.elementosIncluidos[indice] }))
      .filter(({ elemento }) => (secciones.get(elemento.id) ?? 'EPC') === grupo));
    for (let grupo = 0; grupo < grupos.length; grupo++) {
      if (grupo === 1) for (let fila = 75; fila <= 78; fila++) copiar(fila);
      if (grupo === 2) for (let fila = 131; fila <= 134; fila++) copiar(fila);
      if (agrupadas[grupo].length === 0) copiar(grupo === 0 ? 17 : grupo === 1 ? 79 : 135, false);
      for (const { fila, elemento } of agrupadas[grupo]) {
        const valores = [fila.placa.valor, '', fila.descripcion.valor, elemento.nombreOperativo,
          '', '', fila.profesorResponsable.valor, '', '', '', ''];
        const partes = valores.map((texto, indice) => {
          if (texto.length > 32767) throw new Error('TEXTO_SUPERA_LIMITE_EXCEL');
          const ancho = Math.max(1, (hoja.getColumn(indice + 1).width ?? 10) - 3);
          const fragmentos: string[] = []; let fragmento = ''; let linea = 0; let lineas = 1;
          for (const caracter of texto) {
            if (lineas >= 20) {
              fragmentos.push(fragmento); fragmento = ''; linea = 0; lineas = 1;
            }
            fragmento += caracter;
            if (caracter === '\n') { lineas++; linea = 0; }
            else if (++linea >= ancho) { lineas++; linea = 0; }
          }
          fragmentos.push(fragmento); return fragmentos;
        });
        // Continuaciones dentro de la sección conservan literalmente el texto, sin recortarlo ni repetir placas.
        for (let parte = 0; parte < Math.max(...partes.map((item) => item.length)); parte++) {
          const destino = copiar(17, false); const fragmentos = partes.map((item) => item[parte] ?? '');
          for (let col = 1; col <= 11; col++) {
            const celda = hoja.getCell(destino, col); celda.value = fragmentos[col - 1];
            celda.alignment = { ...celda.alignment, wrapText: true, vertical: 'middle' };
            if (col === 1) celda.numFmt = '@';
          }
          const lineas = Math.max(...fragmentos.map((texto, indice) => texto.split('\n').reduce((n, linea) => n + Math.max(1, Math.ceil(linea.length / Math.max(1, (hoja.getColumn(indice + 1).width ?? 10) - 3))), 0)));
          hoja.getRow(destino).height = Math.min(409.5, Math.max(30, lineas * 13 + 8));
        }
      }
    }
    for (let fila = 139; fila <= 148; fila++) copiar(fila);
    for (const rango of combinadas) {
      const [inicio, fin] = rango.split(':');
      const a = /^([A-Z]+)(\d+)$/.exec(inicio)!; const b = /^([A-Z]+)(\d+)$/.exec(fin)!;
      const desde = mapa.get(Number(a[2])); const hasta = mapa.get(Number(b[2]));
      if (desde !== undefined && hasta !== undefined && hasta - desde === Number(b[2]) - Number(a[2])) hoja.mergeCells(`${a[1]}${desde}:${b[1]}${hasta}`);
    }
    for (const rango of hoja.model.merges) { const principal = hoja.getCell(rango.split(':')[0]); if (principal.value === null) principal.value = ''; }
    const admin = solicitud.administrativos;
    for (const [celda, valor] of Object.entries({ D5: admin.nombreFuncionario, D6: admin.sede, D7: admin.edificio, D8: admin.ualAsociada,
      D9: datos.aulaNombre, D10: admin.codigoEspacio, D11: admin.revisorNombre })) {
      const campo = hoja.getCell(celda); campo.value = valor ?? ''; campo.alignment = { ...campo.alignment, wrapText: true };
      hoja.getRow(Number(campo.row)).height = Math.max(30, Math.ceil((valor?.length ?? 0) / 38) * 13 + 8);
    }
    hoja.getCell('F1').value = ''; // La imagen en celda de Excel moderno se convierte a dibujo portable.
    const imagen = libro.addImage({ base64: 'data:image/png;base64,' + (await readFile(join(__dirname, 'plantillas', 'logo-encabezado.png'))).toString('base64'), extension: 'png' });
    hoja.addImage(imagen, 'F1:G3');
    const firmar = (origen: number, col: string, valor: string | undefined) => { hoja.getCell(`${col}${mapa.get(origen)!}`).value = valor ?? ''; };
    firmar(143, 'B', admin.revisorNombre); firmar(143, 'E', admin.profesionalNombre); firmar(143, 'H', admin.coordinadorNombre);
    firmar(144, 'B', admin.revisorDocumento); firmar(144, 'E', admin.profesionalDocumento); firmar(144, 'H', admin.coordinadorDocumento);
    firmar(145, 'B', 'Revisor de inventario (Contratista/Funcionario)');
    firmar(145, 'E', 'Profesional de Laboratorio'); firmar(145, 'H', 'Coordinador de Laboratorios de Facultad de Ingeniería');
    const actualizado = hoja.getCell(`F${mapa.get(147)!}`); actualizado.value = new Date(datos.previsualizacion.fechaCorte); actualizado.numFmt = 'yyyy-mm-dd';
    if (hoja.rowCount >= siguiente) hoja.spliceRows(siguiente, hoja.rowCount - siguiente + 1);
    hoja.autoFilter = undefined;
    hoja.pageSetup.printArea = `A1:K${siguiente - 1}`;
    hoja.pageSetup.fitToPage = true; hoja.pageSetup.fitToWidth = 1; hoja.pageSetup.fitToHeight = 0;
    hoja.pageSetup.printTitlesRow = '1:16';
    // Hojas auxiliares del ejemplo no son fuentes de datos del Núcleo. Conserva estructura y borra personas/equipos del ejemplo.
    for (const nombre of ['Mobiliario', 'HV']) {
      const auxiliar = libro.getWorksheet(nombre)!;
      auxiliar.eachRow((fila, numero) => { if (numero > 1) fila.eachCell((celda) => { celda.value = null; celda.note = ''; }); });
      auxiliar.autoFilter = undefined;
    }
    const auxiliar = libro.getWorksheet('Hoja1')!;
    for (const fila of [21, 22]) for (const col of ['B', 'E', 'H']) auxiliar.getCell(`${col}${fila}`).value = '';
    auxiliar.getCell('F25').value = new Date(datos.previsualizacion.fechaCorte);
    auxiliar.getCell('F25').numFmt = 'yyyy-mm-dd';
    for (const pagina of libro.worksheets) pagina.eachRow((fila) => fila.eachCell((celda) => { celda.note = ''; }));
    return Buffer.from(await libro.xlsx.writeBuffer());
  }
}
