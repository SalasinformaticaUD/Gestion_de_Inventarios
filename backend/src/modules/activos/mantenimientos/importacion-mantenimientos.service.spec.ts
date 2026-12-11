import { Workbook } from 'exceljs';
import type { Prisma, RegistroImportacion } from '@prisma/client';
import type { PrismaService } from '../../../prisma/prisma.service';
import { AuditService } from '../../../platform/audit/audit.service';
import { AdaptadoresImportacionService } from '../../../platform/importaciones/adaptadores-importacion.service';
import type { ContextoImportacion, FilaFuente } from '../../../platform/importaciones/importaciones.contract';
import { LectorXlsxService } from '../../../platform/importaciones/lector-xlsx.service';
import { ImportacionMantenimientosService } from './importacion-mantenimientos.service';
import { MantenimientosService } from './mantenimientos.service';

const elementoId = '11111111-1111-4111-8111-111111111111';
const contexto: ContextoImportacion = { importacionId: 'importacion', archivoId: 'archivo', actorId: 'capturista', opciones: {
  hojas: [{ nombre: 'Histórico', filaEncabezado: 1, columnas: {
    placa: 'A', realizadoEn: 'B', tipo: 'C', descripcion: 'D', responsable: 'E', resultado: 'F',
  } }],
} };
const fila: FilaFuente = { hoja: 'Histórico', fila: 2, valores: {
  A: 'abc-123', B: '2025-01-02T10:00:00.000Z', C: 'PREVENTIVO', D: 'Limpieza', E: 'Técnico histórico', F: 'Correcto',
} };

function entorno() {
  const elemento = { id: elementoId, placaNormalizada: 'ABC123', estadoAdministrativo: 'VIGENTE', vigenteHasta: null, estadoOperativo: 'FUNCIONANDO' };
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([elemento]),
    elemento: { findMany: jest.fn().mockResolvedValue([elemento]), findFirst: jest.fn().mockResolvedValue(null),
      findUnique: jest.fn().mockResolvedValue(elemento), update: jest.fn() },
    mantenimiento: { create: jest.fn().mockImplementation(async ({ data }) => ({ id: 'mantenimiento', ...data })),
      findUnique: jest.fn().mockResolvedValue({ elemento: { ubicacionActualId: 'aula' } }) },
    auditoriaEvento: { create: jest.fn().mockResolvedValue({}) },
    registroImportacion: { findFirst: jest.fn().mockResolvedValue({ id: 'registro', hoja: 'Histórico', fila: 2, consolidadoEn: new Date(),
      importacion: { id: contexto.importacionId, archivoId: contexto.archivoId, fuente: 'MANTENIMIENTO', versionAdaptador: '1' } }) },
  };
  const $transaction = jest.fn().mockImplementation((op) => op(tx));
  const prisma = { ...tx, $transaction } as unknown as PrismaService;
  const servicio = new MantenimientosService(prisma, new AuditService(prisma));
  const registro = new AdaptadoresImportacionService();
  const adaptador = new ImportacionMantenimientosService(prisma, registro, servicio);
  return { tx, prisma, servicio, registro, adaptador, $transaction };
}

async function registroValido(e: ReturnType<typeof entorno>): Promise<RegistroImportacion> {
  const validacion = await e.adaptador.validar(fila, contexto);
  return { id: 'registro', importacionId: contexto.importacionId, hoja: fila.hoja, fila: fila.fila,
    valoresOriginales: fila.valores, valoresNormalizados: validacion.valoresNormalizados, clasificacion: validacion.clasificacion,
    motivos: [], decision: 'CONFIRMAR', decididoPor: contexto.actorId, decididoEn: new Date(), consolidadoEn: null, resultado: null, errorCodigo: null } as RegistroImportacion;
}

describe('Importación de mantenimientos históricos', () => {
  it('registra la fuente y valida un XLSX real con mapeo explícito, sin marcar fechas repetidas como duplicadas', async () => {
    const e = entorno(); e.adaptador.onModuleInit();
    expect(e.registro.obtener('MANTENIMIENTO')).toBe(e.adaptador);
    const libro = new Workbook(); const hoja = libro.addWorksheet('Histórico');
    hoja.addRow(['Placa', 'Fecha', 'Tipo', 'Descripción', 'Responsable', 'Resultado']);
    hoja.addRow(Object.values(fila.valores)); hoja.addRow(Object.values(fila.valores));
    const filas = await new LectorXlsxService().extraerEnProceso(Buffer.from(await libro.xlsx.writeBuffer()));
    expect((await e.adaptador.validar(filas[0], contexto)).clasificacion).toBe('NO_RECONOCIDA');
    for (const fuente of filas.slice(1)) expect(await e.adaptador.validar(fuente, contexto)).toMatchObject({ clasificacion: 'LISTA', motivos: [],
      valoresNormalizados: { elementoId, responsable: 'Técnico histórico', placaNormalizada: 'ABC123' } });
  });

  it.each([
    ['fecha inválida', { B: 'no-fecha' }], ['tipo vacío', { C: '' }], ['descripción vacía', { D: '' }],
    ['responsable vacío', { E: '' }], ['fórmula', { D: '=A1' }], ['tipo de resultado inválido', { F: 4 }],
  ])('deja en revisión: %s', async (_nombre, cambios) => {
    const e = entorno();
    expect(await e.adaptador.validar({ ...fila, valores: { ...fila.valores, ...cambios } }, contexto)).toMatchObject({ clasificacion: 'INCOMPLETA' });
    expect(e.tx.elemento.findMany).not.toHaveBeenCalled();
  });

  it('acepta resultado opcional vacío conforme al DTO existente', async () => {
    expect((await entorno().adaptador.validar({ ...fila, valores: { ...fila.valores, F: '' } }, contexto)).clasificacion).toBe('LISTA');
  });

  it('rechaza opciones sin identidad y mapeos de estados históricos', async () => {
    const e = entorno();
    await expect(e.adaptador.validarOpciones({ hojas: [] })).rejects.toThrow();
    const hojas = [{ nombre: 'Histórico', filaEncabezado: 1, columnas: { realizadoEn: 'A', tipo: 'B', descripcion: 'C', responsable: 'D' } }];
    await expect(e.adaptador.validarOpciones({ hojas })).rejects.toThrow();
    await expect(e.adaptador.validarOpciones({ hojas: [{ ...hojas[0], columnas: { ...hojas[0].columnas, placa: 'E', estadoOperativoResultante: 'F' } }] })).rejects.toThrow();
  });

  it('mantiene en conflicto la identidad ambigua y no intenta crear activos', async () => {
    const e = entorno(); e.tx.elemento.findMany.mockResolvedValue([{ id: elementoId, placaNormalizada: 'ABC123' }, { id: 'otro', placaNormalizada: 'ABC123' }] as never);
    expect(await e.adaptador.validar(fila, contexto)).toMatchObject({ clasificacion: 'EN_CONFLICTO', motivos: ['IDENTIDAD_AMBIGUA_O_DISCORDANTE'] });
    expect(e.tx.mantenimiento.create).not.toHaveBeenCalled();
  });

  it('acepta UUID exacto para elementos sin placa y rechaza UUID discordante con la placa', async () => {
    const e = entorno();
    const opciones = { hojas: [{ nombre: 'Histórico', filaEncabezado: 1, columnas: { elementoId: 'A', realizadoEn: 'B', tipo: 'C', descripcion: 'D', responsable: 'E' } }] };
    expect((await e.adaptador.validar({ ...fila, valores: { ...fila.valores, A: elementoId } }, { ...contexto, opciones })).clasificacion).toBe('LISTA');
    const mixtas = { hojas: [{ ...opciones.hojas[0], columnas: { ...opciones.hojas[0].columnas, placa: 'G' } }] };
    expect((await e.adaptador.validar({ ...fila, valores: { ...fila.valores, A: elementoId, G: 'otra' } }, { ...contexto, opciones: mixtas })).clasificacion).toBe('EN_CONFLICTO');
  });

  it('deja en conflicto elementos inexistentes o no vigentes sin abortar otras filas', async () => {
    const e = entorno(); e.tx.elemento.findMany.mockResolvedValueOnce([]);
    expect((await e.adaptador.validar(fila, contexto)).clasificacion).toBe('EN_CONFLICTO');
    expect((await e.adaptador.validar({ ...fila, fila: 3 }, contexto)).clasificacion).toBe('LISTA');
    expect(e.tx.elemento.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ vigenteHasta: null, estadoAdministrativo: 'VIGENTE' }) }));
  });

  it('usa la transacción recibida y el actor de confirmación; nunca aplica estados históricos', async () => {
    const e = entorno(); const registro = await registroValido(e);
    registro.valoresNormalizados = { ...(registro.valoresNormalizados as object), estadoOperativoResultante: 'DANADO', actorId: 'ajeno' };
    const resultado = await e.adaptador.consolidar(registro, contexto, e.tx as unknown as Prisma.TransactionClient);
    expect(resultado).toMatchObject({ mantenimientoId: 'mantenimiento', registroId: registro.id, archivoId: contexto.archivoId, hoja: 'Histórico', fila: 2 });
    expect(e.$transaction).not.toHaveBeenCalled();
    expect(e.tx.elemento.update).not.toHaveBeenCalled();
    expect(e.tx.mantenimiento.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ responsable: 'Técnico histórico', estadoOperativoResultante: undefined }) }));
    expect(e.tx.auditoriaEvento.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ actorId: contexto.actorId, accion: 'CREATE' }) }));
  });

  it('rechaza fila sin confirmar, otro actor y cambios de identidad posteriores al staging', async () => {
    const e = entorno(); const registro = await registroValido(e); const tx = e.tx as unknown as Prisma.TransactionClient;
    await expect(e.adaptador.consolidar({ ...registro, decision: 'PENDIENTE' }, contexto, tx)).rejects.toThrow();
    await expect(e.adaptador.consolidar({ ...registro, decididoPor: 'ajeno' }, contexto, tx)).rejects.toThrow();
    e.tx.elemento.findUnique.mockResolvedValueOnce({ placaNormalizada: 'OTRA' } as never);
    await expect(e.adaptador.consolidar(registro, contexto, tx)).rejects.toThrow();
    expect(e.tx.mantenimiento.create).not.toHaveBeenCalled();
  });

  it('es idempotente por registro consolidado y conserva el resultado de procedencia', async () => {
    const e = entorno(); const registro = await registroValido(e); const tx = e.tx as unknown as Prisma.TransactionClient;
    const resultado = await e.adaptador.consolidar(registro, contexto, tx);
    expect(await e.adaptador.consolidar({ ...registro, consolidadoEn: new Date(), resultado: resultado as Prisma.JsonObject }, contexto, tx)).toEqual(resultado);
    expect(e.tx.mantenimiento.create).toHaveBeenCalledTimes(1);
  });

  it('no permite continuar la consolidación si falla la auditoría de mantenimiento', async () => {
    const e = entorno(); const registro = await registroValido(e);
    e.tx.auditoriaEvento.create.mockRejectedValueOnce(new Error('fallo auditoría'));
    await expect(e.adaptador.consolidar(registro, contexto, e.tx as unknown as Prisma.TransactionClient)).rejects.toThrow('fallo auditoría');
    expect(e.$transaction).not.toHaveBeenCalled();
  });

  it('revalida vigencia dentro de la transacción aunque la fila estuviera lista', async () => {
    const e = entorno(); const registro = await registroValido(e);
    e.tx.elemento.findUnique.mockResolvedValueOnce({ placaNormalizada: 'ABC123' } as never)
      .mockResolvedValueOnce({ vigenteHasta: new Date(), estadoAdministrativo: 'DADO_DE_BAJA' } as never);
    await expect(e.adaptador.consolidar(registro, contexto, e.tx as unknown as Prisma.TransactionClient))
      .rejects.toMatchObject({ response: { codigo: 'ELEMENTO_NO_VIGENTE' } });
    expect(e.tx.mantenimiento.create).not.toHaveBeenCalled();
  });

  it('consulta procedencia por el resultado persistido y respeta ámbito', async () => {
    const e = entorno();
    expect(await e.servicio.procedencia('mantenimiento')).toMatchObject({ mantenimientoId: 'mantenimiento', procedencia: {
      archivoId: contexto.archivoId, registroId: 'registro', hoja: 'Histórico', fila: 2, versionAdaptador: '1',
    } });
    expect(e.tx.registroImportacion.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ resultado: { path: ['mantenimientoId'], equals: 'mantenimiento' } }) }));
    e.tx.registroImportacion.findFirst.mockClear();
    await expect(e.servicio.procedencia('mantenimiento', { id: 'ajeno', permisos: new Set(), aulas: new Set(), bodegas: new Set(), administrador: false })).rejects.toThrow();
    expect(e.tx.registroImportacion.findFirst).not.toHaveBeenCalled();
  });

  it('devuelve procedencia null para captura manual y 404 para mantenimiento inexistente', async () => {
    const e = entorno(); e.tx.registroImportacion.findFirst.mockResolvedValueOnce(null as never);
    expect(await e.servicio.procedencia('manual')).toEqual({ mantenimientoId: 'manual', procedencia: null });
    e.tx.mantenimiento.findUnique.mockResolvedValueOnce(null as never);
    await expect(e.servicio.procedencia('ausente')).rejects.toThrow();
  });
});
