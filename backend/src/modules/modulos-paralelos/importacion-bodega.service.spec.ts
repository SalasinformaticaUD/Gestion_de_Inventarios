import { Workbook } from 'exceljs';
import type { Prisma, RegistroImportacion } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { AdaptadoresImportacionService } from '../../platform/importaciones/adaptadores-importacion.service';
import { LectorXlsxService } from '../../platform/importaciones/lector-xlsx.service';
import type { ContextoImportacion, FilaFuente } from '../../platform/importaciones/importaciones.contract';
import { ImportacionBodegaService } from './importacion-bodega.service';

const categoriaId = '11111111-1111-4111-8111-111111111111';
const contexto: ContextoImportacion = { importacionId: 'importacion', archivoId: 'archivo', actorId: 'actor', opciones: {
  categoriaId, hojas: [{ nombre: 'Apertura', filaEncabezado: 1, columnas: {
    nombre: 'A', marca: 'B', presentacion: 'C', factorUnidades: 'D', existenciasCerradas: 'E', unidadesSueltas: 'F',
  } }],
} };
const fila: FilaFuente = { hoja: 'Apertura', fila: 2, valores: { A: 'Marcador', B: 'Marca', C: 'Caja', D: '50', E: '10', F: '2' } };
function entorno() {
  const prisma = { categoriaBodega: { findUnique: jest.fn().mockResolvedValue({ id: categoriaId }) },
    insumoBodega: { findFirst: jest.fn().mockResolvedValue(null) } };
  const registrarInicial = jest.fn().mockResolvedValue({ id: 'insumo', saldoNormalizado: 502 });
  const registro = new AdaptadoresImportacionService();
  const servicio = new ImportacionBodegaService(prisma as unknown as PrismaService, registro, { registrarInicial });
  return { prisma, registrarInicial, servicio, registro };
}
async function registroValido(e: ReturnType<typeof entorno>) {
  const validacion = await e.servicio.validar(fila, contexto);
  return { id: 'registro', importacionId: contexto.importacionId, hoja: fila.hoja, fila: fila.fila,
    ...validacion, decision: 'CONFIRMAR', decididoPor: contexto.actorId, consolidadoEn: null, resultado: null } as unknown as RegistroImportacion;
}

describe('Adaptador INVENTARIO_BODEGA', () => {
  it('se registra y procesa celdas numéricas de un XLSX real mediante el lector común', async () => {
    const e = entorno(); e.servicio.onModuleInit(); expect(e.registro.obtener('INVENTARIO_BODEGA')).toBe(e.servicio);
    const libro = new Workbook(); const hoja = libro.addWorksheet('Apertura');
    hoja.addRow(['Nombre', 'Marca', 'Presentación', 'Factor', 'Cerradas', 'Sueltas']);
    hoja.addRow(['Marcador', 'Marca', 'Caja', 50, 10, 2]);
    const filas = await new LectorXlsxService().extraerEnProceso(Buffer.from(await libro.xlsx.writeBuffer()));
    expect((await e.servicio.validar(filas[0], contexto)).clasificacion).toBe('NO_RECONOCIDA');
    expect(await e.servicio.validar(filas[1], contexto)).toMatchObject({ clasificacion: 'LISTA', valoresNormalizados: {
      categoriaId, nombre: 'Marcador', factorUnidades: 50, existenciasCerradas: 10, unidadesSueltas: 2,
    } });
  });
  it.each([{ D: '0' }, { D: '2147483648', E: '0' }, { E: '-1' }, { F: '50' }, { E: '1.5' },
    { D: '1e2' }, { E: '99999999999999999' }, { E: '2147483647', D: '50' }, { A: '' }, { C: '' }, { A: '=A1' }])
  ('deja cantidades/datos inválidos en revisión: %j', async (cambios) => {
    expect((await entorno().servicio.validar({ ...fila, valores: { ...fila.valores, ...cambios } }, contexto)).clasificacion).toBe('INCOMPLETA');
  });
  it('rechaza categoría inexistente y columnas repetidas o ausentes', async () => {
    const e = entorno(); e.prisma.categoriaBodega.findUnique.mockResolvedValueOnce(null);
    await expect(e.servicio.validarOpciones(contexto.opciones)).rejects.toThrow();
    await expect(e.servicio.validarOpciones({ categoriaId, hojas: [{ nombre: 'Apertura', filaEncabezado: 1, columnas: { nombre: 'A' } }] })).rejects.toThrow();
    await expect(e.servicio.validarOpciones({ categoriaId, hojas: [{ nombre: 'Apertura', filaEncabezado: 1,
      columnas: { nombre: 'A', presentacion: 'A', factorUnidades: 'D', existenciasCerradas: 'E', unidadesSueltas: 'F' } }] })).rejects.toThrow();
  });
  it('detecta filas duplicadas sin fusionarlas y conserva variantes de marca', async () => {
    const e = entorno(); const resultados = await e.servicio.preparar([fila, { ...fila, fila: 3, valores: { ...fila.valores, A: ' marcador ' } },
      { ...fila, fila: 4, valores: { ...fila.valores, B: 'Otra marca' } }], contexto);
    expect(resultados.get(JSON.stringify(['Apertura', 2]))?.clasificacion).toBe('DUPLICADA');
    expect(resultados.get(JSON.stringify(['Apertura', 3]))?.clasificacion).toBe('DUPLICADA');
    expect(resultados.get(JSON.stringify(['Apertura', 4]))?.clasificacion).toBe('LISTA');
  });
  it('no reemplaza ni reabastece insumos existentes', async () => {
    const e = entorno(); e.prisma.insumoBodega.findFirst.mockResolvedValueOnce({ id: 'existente' } as never);
    expect(await e.servicio.validar(fila, contexto)).toMatchObject({ clasificacion: 'EN_CONFLICTO', motivos: ['INSUMO_EXISTENTE_NO_SE_REEMPLAZA_NI_REABASTECE'] });
    expect(e.registrarInicial).not.toHaveBeenCalled();
  });
  it('consolida con actor autorizado, transacción recibida y saldo inicial en procedencia', async () => {
    const e = entorno(); const registro = await registroValido(e); const tx = {} as Prisma.TransactionClient;
    expect(await e.servicio.consolidar(registro, contexto, tx)).toMatchObject({ insumoId: 'insumo', saldoInicialNormalizado: 502,
      registroId: registro.id, archivoId: contexto.archivoId, hoja: 'Apertura', fila: 2 });
    expect(e.registrarInicial).toHaveBeenCalledWith(expect.objectContaining({ actorId: contexto.actorId, existenciasCerradas: 10 }), tx);
  });
  it('reutiliza el resultado consolidado sin volver a registrar saldo', async () => {
    const e = entorno(); const registro = await registroValido(e); const resultado = { insumoId: 'previo' };
    expect(await e.servicio.consolidar({ ...registro, consolidadoEn: new Date(), resultado }, contexto, {} as Prisma.TransactionClient)).toEqual(resultado);
    expect(e.registrarInicial).not.toHaveBeenCalled();
  });
  it('rechaza filas no confirmadas, actor diferente y categoría alterada', async () => {
    const e = entorno(); const registro = await registroValido(e); const tx = {} as Prisma.TransactionClient;
    await expect(e.servicio.consolidar({ ...registro, decision: 'PENDIENTE' }, contexto, tx)).rejects.toThrow();
    await expect(e.servicio.consolidar({ ...registro, decididoPor: 'otro' }, contexto, tx)).rejects.toThrow();
    await expect(e.servicio.consolidar({ ...registro, valoresNormalizados: { ...(registro.valoresNormalizados as object), categoriaId: 'otra' } }, contexto, tx)).rejects.toThrow();
    expect(e.registrarInicial).not.toHaveBeenCalled();
  });
});
