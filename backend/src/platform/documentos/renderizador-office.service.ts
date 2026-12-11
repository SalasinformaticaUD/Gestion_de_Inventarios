import { Worker } from 'node:worker_threads';
import { join } from 'node:path';
import { BadRequestException, Injectable } from '@nestjs/common';
import Docxtemplater from 'docxtemplater';
import PizZip from 'pizzip';
import ImageModule from 'docxtemplater-image-module-free';
import { imageSize } from 'image-size';
import { Workbook, type Worksheet } from 'exceljs';
import { abrirOffice } from './office-validation';

function campo(datos: unknown, ruta: string): unknown {
  if (ruta === '.') return datos;
  if (!/^[a-zA-Z0-9_]+(\.[a-zA-Z0-9_]+)*$/.test(ruta) || ruta.split('.').some(k => ['constructor','prototype','__proto__'].includes(k))) throw new BadRequestException({ codigo: 'MARCADOR_PLANTILLA_INVALIDO' });
  return ruta.split('.').reduce<unknown>((valor, clave) => valor && typeof valor === 'object' && Object.hasOwn(valor, clave) ? (valor as Record<string, unknown>)[clave] : undefined, datos);
}
const texto = (valor: unknown): string => valor === undefined || valor === null ? '' : typeof valor === 'string' || typeof valor === 'number' || typeof valor === 'boolean' ? String(valor) : '';
@Injectable()
export class RenderizadorOfficeService {
  private duplicarFila(hoja: Worksheet, numero: number, adicionales: number): void {
    if (adicionales < 1) return;
    const rangos = [...hoja.model.merges];
    const desplazar: string[] = [];
    for (const rango of rangos) {
      const partes = /^([A-Z]+)(\d+):([A-Z]+)(\d+)$/.exec(rango);
      if (!partes) continue;
      const desde = Number(partes[2]); const hasta = Number(partes[4]);
      if (desde <= numero && hasta >= numero) throw new BadRequestException({ codigo: 'FILA_REPETIBLE_CON_COMBINACIONES_NO_ADMITIDA' });
      if (desde > numero) { hoja.unMergeCells(rango); desplazar.push(`${partes[1]}${desde + adicionales}:${partes[3]}${hasta + adicionales}`); }
    }
    hoja.duplicateRow(numero, adicionales, true);
    for (const rango of desplazar) hoja.mergeCells(rango);
    for (const imagen of hoja.getImages()) {
      if (imagen.range.tl.row >= numero) imagen.range.tl.row += adicionales;
      if (imagen.range.br?.row >= numero) imagen.range.br.row += adicionales;
    }
    if (hoja.pageSetup.printArea) hoja.pageSetup.printArea = hoja.pageSetup.printArea.replace(/(\$?[A-Z]+\$?)(\d+)/g, (_m, columna: string, fila: string) => columna + (Number(fila) > numero ? Number(fila) + adicionales : fila));
  }
  async enSegundoPlano(plantilla: Buffer, formato: 'XLSX' | 'DOCX', datos: Record<string, unknown>, imagenes: Record<string, Buffer>, camposRequeridos: string[], signal: AbortSignal): Promise<Buffer> {
    if (signal.aborted) throw new Error('LEASE_TRABAJO_PERDIDO');
    return new Promise((resolve, reject) => {
      const worker = new Worker(join(__dirname, 'renderizador-office.worker.js'), { workerData: { plantilla, formato, datos, imagenes, camposRequeridos }, resourceLimits: { maxOldGenerationSizeMb: 256, maxYoungGenerationSizeMb: 32 } });
      const terminar = () => { void worker.terminate(); reject(new Error('RENDERIZADO_DOCUMENTAL_CANCELADO')); };
      const timer = setTimeout(terminar, 120_000);
      signal.addEventListener('abort', terminar, { once: true });
      const limpiar = () => { clearTimeout(timer); signal.removeEventListener('abort', terminar); };
      worker.once('message', (mensaje: { contenido?: Uint8Array; error?: string }) => {
        limpiar();
        if (mensaje.contenido) resolve(Buffer.from(mensaje.contenido));
        else reject(new BadRequestException({ codigo: mensaje.error ?? 'RENDERIZADO_DOCUMENTAL_FALLIDO' }));
      });
      worker.once('error', error => { limpiar(); reject(error); });
      worker.once('exit', codigo => { limpiar(); if (codigo !== 0) reject(new Error('RENDERIZADO_DOCUMENTAL_INTERRUMPIDO')); });
    });
  }
  dimensiones(contenido: Buffer): [number, number] {
    const imagen = imageSize(contenido);
    if (!imagen.width || !imagen.height || !['png','jpg','jpeg'].includes(imagen.type ?? '')) throw new BadRequestException({ codigo: 'FOTOGRAFIA_DOCUMENTAL_INVALIDA' });
    const escala = Math.min(240 / imagen.width, 180 / imagen.height, 1);
    return [Math.max(1, Math.round(imagen.width * escala)), Math.max(1, Math.round(imagen.height * escala))];
  }
  async renderizar(plantilla: Buffer, formato: 'XLSX' | 'DOCX', datos: Record<string, unknown>, imagenes: Record<string, Buffer> = {}, camposRequeridos: string[] = []): Promise<Buffer> {
    await abrirOffice(plantilla, formato);
    const valores = { ...datos, ...Object.fromEntries(Object.keys(imagenes).map(campo => [campo, '__IMAGEN__' + campo])) };
    const usados = new Set<string>();
    let resultado: Buffer;
    if (formato === 'DOCX') {
      const imagen = new ImageModule({ centered: false, getImage: valor => {
        if (typeof valor !== 'string' || !valor.startsWith('__IMAGEN__') || !imagenes[valor.slice(10)]) throw new BadRequestException({ codigo: 'IMAGEN_DOCUMENTAL_NO_DISPONIBLE' });
        return imagenes[valor.slice(10)];
      }, getSize: contenido => this.dimensiones(contenido) });
      const doc = new Docxtemplater(new PizZip(plantilla), { paragraphLoop: true, linebreaks: true, nullGetter: () => '',
        delimiters: { start: '{{', end: '}}' }, modules: [imagen], errorLogging: false,
        parser: tag => { usados.add(tag.trim()); return { get: scope => campo(scope, tag.trim()) }; } });
      doc.render(valores);
      resultado = doc.getZip().generate({ type: 'nodebuffer', compression: 'DEFLATE' });
    } else {
      const libro = new Workbook();
      await libro.xlsx.load(plantilla as unknown as Parameters<Workbook['xlsx']['load']>[0]);
      for (const hoja of libro.worksheets) {
        // Filas repetibles: {{#elementos}} y {{/elementos}} en la misma fila modelo.
        for (let numero = hoja.rowCount; numero >= 1; numero--) {
          const fila = hoja.getRow(numero);
          const celdas: { columna: number; valor: string }[] = [];
          fila.eachCell(c => { if (typeof c.value === 'string') celdas.push({ columna: Number(c.col), valor: c.value }); });
          const marcador = celdas.map(c => c.valor).join(' ').match(/\{\{#([\w.]+)\}\}/);
          if (!marcador) continue;
          usados.add(marcador[1]);
          const lista = campo(valores, marcador[1]);
          if (lista !== undefined && !Array.isArray(lista)) throw new BadRequestException({ codigo: 'LISTA_DOCUMENTAL_INVALIDA' });
          const items = (lista ?? []) as unknown[];
          if (items.length > 1000 || !celdas.some(c => c.valor.includes('{{/' + marcador[1] + '}}'))) throw new BadRequestException({ codigo: 'FILA_REPETIBLE_INVALIDA' });
          const altura = fila.height;
          if (items.length > 1) this.duplicarFila(hoja, numero, items.length - 1);
          if (!items.length) { celdas.forEach(c => { fila.getCell(c.columna).value = ''; }); continue; }
          items.forEach((item, indice) => {
            const destino = hoja.getRow(numero + indice); destino.height = altura;
            for (const celda of celdas) {
              const valor = celda.valor.replace(/\{\{[#/][\w.]+\}\}/g, '').replace(/\{\{([\w.]+)\}\}/g, (_m, ruta: string) => { usados.add(ruta); return texto(campo(item, ruta) ?? campo(valores, ruta)); });
              destino.getCell(celda.columna).value = valor;
              destino.getCell(celda.columna).alignment = { ...destino.getCell(celda.columna).alignment, wrapText: true };
            }
            destino.height = Math.min(409, Math.max(altura ?? 20, ...celdas.map(c => Math.ceil(texto(destino.getCell(c.columna).value).length / Math.max(5, (hoja.getColumn(c.columna).width ?? 10) - 2)) * 15)));
          });
        }
        hoja.eachRow(fila => fila.eachCell(celda => {
          if (typeof celda.value !== 'string' || celda.value.startsWith('{{%')) return;
          celda.value = celda.value.replace(/\{\{([\w.]+)\}\}/g, (_m, ruta: string) => { usados.add(ruta); return texto(campo(valores, ruta)); });
        }));
        // Excel limita altura de fila: el texto largo continúa en filas con el mismo estilo.
        for (let numero = hoja.rowCount; numero >= 1; numero--) {
          const fila = hoja.getRow(numero);
          const celdas: { columna: number; partes: string[] }[] = [];
          fila.eachCell(celda => {
            if (typeof celda.value !== 'string' || celda.value.startsWith('{{%')) return;
            const ancho = Math.max(5, (hoja.getColumn(Number(celda.col)).width ?? 10) - 3);
            const partes: string[] = []; let parte = ''; let linea = 0; let lineas = 1;
            for (const caracter of celda.value) {
              if (lineas >= 24) { partes.push(parte); parte = ''; linea = 0; lineas = 1; }
              parte += caracter;
              if (caracter === '\n') { lineas++; linea = 0; }
              else if (++linea >= ancho) { lineas++; linea = 0; }
            }
            partes.push(parte); celdas.push({ columna: Number(celda.col), partes });
          });
          const cantidad = Math.max(1, ...celdas.map(c => c.partes.length));
          if (cantidad > 1) {
            if (fila.cellCount > 0 && celdas.some(c => fila.getCell(c.columna).isMerged)) throw new BadRequestException({ codigo: 'CONTINUACION_TEXTO_EN_CELDA_COMBINADA_NO_ADMITIDA' });
            this.duplicarFila(hoja, numero, cantidad - 1);
          }
          for (let indice = 0; indice < cantidad; indice++) {
            const destino = hoja.getRow(numero + indice);
            let alto = destino.height ?? 20;
            if (indice > 0) destino.eachCell(c => { c.value = null; });
            for (const celda of celdas) {
              const valor = celda.partes[indice] ?? ''; const actual = destino.getCell(celda.columna);
              actual.value = valor; actual.alignment = { ...actual.alignment, wrapText: true };
              const ancho = Math.max(5, (hoja.getColumn(celda.columna).width ?? 10) - 3);
              const lineas = valor.split('\n').reduce((n, texto) => n + Math.max(1, Math.ceil(texto.length / ancho)), 0);
              alto = Math.max(alto, lineas * 15 + 8);
            }
            destino.height = Math.min(409, alto);
          }
        }
        // Insertar imágenes después de expandir texto mantiene su posición y proporción.
        hoja.eachRow(fila => fila.eachCell(celda => {
          if (typeof celda.value !== 'string') return;
          const fotografia = /^\{\{%([\w.]+)\}\}$/.exec(celda.value);
          if (!fotografia) return;
          const contenido = imagenes[fotografia[1]]; celda.value = '';
          if (contenido) {
            const [width,height] = this.dimensiones(contenido);
            const extension = imageSize(contenido).type === 'png' ? 'png' : 'jpeg';
            const id = libro.addImage({ buffer: contenido as unknown as Parameters<Workbook['addImage']>[0]['buffer'], extension });
            hoja.addImage(id, { tl: { col: Number(celda.col) - 1, row: Number(celda.row) - 1 }, ext: { width, height } });
            fila.height = Math.max(fila.height ?? 20, height * 0.75);
          }
        }));
      }
      resultado = Buffer.from(await libro.xlsx.writeBuffer());
    }
    if (camposRequeridos.some(c => !usados.has(c))) throw new BadRequestException({ codigo: 'PLANTILLA_NO_CUBRE_MODELO_DOCUMENTAL', campos: camposRequeridos.filter(c => !usados.has(c)) });
    const zip = await abrirOffice(resultado, formato);
    for (const nombre of Object.keys(zip.files).filter(n => /^(word\/.*\.xml|xl\/sharedStrings.xml)$/.test(n))) {
      if (/\{\{[^}]+\}\}/.test((await zip.files[nombre].async('string')).replace(/<[^>]+>/g, ''))) throw new BadRequestException({ codigo: 'MARCADORES_DOCUMENTALES_SIN_RESOLVER' });
    }
    return resultado;
  }
}





