import type { Prisma, RegistroImportacion } from '@prisma/client';
import type { PrismaService } from '../../../prisma/prisma.service';
import type { AdaptadoresImportacionService } from '../../../platform/importaciones/adaptadores-importacion.service';
import type { ContextoImportacion } from '../../../platform/importaciones/importaciones.contract';
import { ImportacionVerificacionesHistoricasService } from './importacion-verificaciones-historicas.service';

const elementoId = '11111111-1111-4111-8111-111111111111';
const ubicacionId = '22222222-2222-4222-8222-222222222222';
const registroId = '33333333-3333-4333-8333-333333333333';
const columnas = {
  elementoId: 'A', ubicacionObservadaId: 'B', fechaAntecedente: 'C', revisorHistorico: 'D',
  estadoAdministrativo: 'E', estadoOperativo: 'F', estadoObsolescencia: 'G',
  estadoUbicacion: 'H', estadoResponsabilidad: 'I',
};
const contexto: ContextoImportacion = {
  importacionId: 'lote', archivoId: 'archivo', actorId: 'admin',
  opciones: { hojas: [{ nombre: 'Verificaciones', filaEncabezado: 1, columnas }] },
};

function escenario() {
  const vigencia = { vigenteDesde: new Date('2020-01-01T00:00:00Z'), vigenteHasta: null };
  const elemento = { id: elementoId, ...vigencia, estadoAdministrativo: 'VIGENTE',
    estadoOperativo: 'FUNCIONANDO', estadoObsolescencia: 'NO_DETERMINADA' };
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([{ id: elementoId }]),
    elemento: { findMany: jest.fn().mockResolvedValue([elemento]), findUniqueOrThrow: jest.fn().mockResolvedValue(elemento), update: jest.fn() },
    ubicacion: { findUnique: jest.fn().mockResolvedValue({ id: ubicacionId, ...vigencia }) },
    verificacion: { findFirst: jest.fn().mockResolvedValue(null), findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue({ id: registroId }) },
    estadoHistoricoElemento: { findFirst: jest.fn().mockResolvedValue(null) },
    mantenimiento: { findFirst: jest.fn().mockResolvedValue(null) },
    registroImportacion: { findFirst: jest.fn().mockResolvedValue(null) },
  };
  const adaptador = new ImportacionVerificacionesHistoricasService(tx as unknown as PrismaService, {} as AdaptadoresImportacionService);
  async function consolidar(fecha: string) {
    const fila = { hoja: 'Verificaciones', fila: 2, valores: {
      A: elementoId, B: ubicacionId, C: fecha, D: 'Revisor de la fuente', E: 'VIGENTE', F: 'DANADO',
      G: 'NO_DETERMINADA', H: 'EN_UBICACION', I: 'SIN_FUNCIONARIO',
    } };
    const evaluada = await adaptador.validar(fila, contexto);
    expect(evaluada.clasificacion).toBe('LISTA');
    const registro = { id: registroId, importacionId: contexto.importacionId, hoja: fila.hoja, fila: fila.fila,
      valoresOriginales: fila.valores, ...evaluada, decision: 'CONFIRMAR', decididoPor: contexto.actorId,
      consolidadoEn: null } as unknown as RegistroImportacion;
    return adaptador.consolidar(registro, contexto, tx as unknown as Prisma.TransactionClient);
  }
  return { tx, consolidar };
}

describe('Precedencia de la verificación histórica', () => {
  it('registra el día y aplica los estados permitidos cuando no hay hechos posteriores', async () => {
    const e = escenario();
    const resultado = await e.consolidar('2025-03-12');
    expect(resultado).toMatchObject({ afectaEstadoVigente: true, precisionFecha: 'DIA',
      fechaOriginal: '2025-03-12', fechaAntecedente: '2025-03-12T05:00:00.000Z',
      revisorHistorico: 'Revisor de la fuente', importadoPor: 'admin' });
    expect(e.tx.elemento.update).toHaveBeenCalledTimes(1);
  });

  it('preserva la primera verificación del día si el antecedente previo no tenía hora', async () => {
    const e = escenario();
    e.tx.verificacion.findMany.mockResolvedValueOnce([{ id: 'primera' }]);
    e.tx.registroImportacion.findFirst.mockResolvedValueOnce({ id: 'primera' });
    const resultado = await e.consolidar('2025-03-12T11:30:00');
    expect(resultado).toMatchObject({ afectaEstadoVigente: false, antecedenteMismoDiaId: 'primera',
      fechaAntecedente: '2025-03-12T16:30:00.000Z' });
    expect(e.tx.elemento.update).not.toHaveBeenCalled();
    expect(e.tx.verificacion.create).toHaveBeenCalledTimes(1);
  });

  it('preserva una verificación posterior con fecha explícita', async () => {
    const e = escenario();
    e.tx.verificacion.findFirst.mockResolvedValueOnce({ id: 'posterior', verificadaEn: new Date('2025-03-13T15:00:00Z') });
    const resultado = await e.consolidar('2025-03-12T11:30:00-05:00');
    expect(resultado).toMatchObject({ afectaEstadoVigente: false, precedente: { id: 'posterior' } });
    expect(e.tx.elemento.update).not.toHaveBeenCalled();
  });
});
