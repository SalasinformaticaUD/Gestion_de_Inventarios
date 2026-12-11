import type { Prisma } from '@prisma/client';
import { proponerIdentidadHistorica, validarVinculoHistorico } from './identidad-importacion-historica';

const elementoId = '11111111-1111-4111-8111-111111111111';
const otroId = '22222222-2222-4222-8222-222222222222';
const seleccionado = {
  id: elementoId, nombre: 'Equipo de laboratorio', placa: 'INV-01', placaNormalizada: 'INV01',
  datosTecnicos: { serie: 'SER-001' }, hojaVida: null, ubicacionActualId: null,
};
const vinculo = {
  elementoId, placaAlRevisar: 'INV01', serie: 'SER-001',
  justificacion: 'Serie cotejada contra el expediente', revisadoPor: 'admin',
};

describe('Identidad de importaciones históricas', () => {
  it('prioriza la serie aunque el nombre no coincida', async () => {
    const tx = { elemento: { findMany: jest.fn()
      .mockResolvedValueOnce([seleccionado])
      .mockResolvedValueOnce([{ ...seleccionado, id: otroId, nombre: 'Monitor Dell', datosTecnicos: { serie: 'SER-002' } }]) } };
    const candidatos = await proponerIdentidadHistorica(tx as unknown as Prisma.TransactionClient, {
      placa: null, serie: 'SER-001', nombre: 'Monitor Dell',
    });
    expect(candidatos.map(e => e.id)).toEqual([elementoId, otroId]);
    expect(candidatos[0].coincidencias).toContain('serie');
  });

  it('acepta un serial que distingue la placa y rechaza un serial repetido o cambiado', async () => {
    const tx = { elemento: {
      findFirst: jest.fn().mockResolvedValue(seleccionado),
      findMany: jest.fn().mockResolvedValueOnce([{ id: otroId }]).mockResolvedValueOnce([])
        .mockResolvedValueOnce([{ id: otroId }]).mockResolvedValueOnce([{ datosTecnicos: { serie: 'SER-001' } }]),
    } };
    const cliente = tx as unknown as Prisma.TransactionClient;
    expect(await validarVinculoHistorico(cliente, { placa: 'INV01' }, vinculo)).toBeNull();
    expect(await validarVinculoHistorico(cliente, { placa: 'INV01' }, vinculo)).toBe('SERIE_NO_DISTINGUE_PLACA_REPETIDA');
    tx.elemento.findFirst.mockResolvedValueOnce({ ...seleccionado, datosTecnicos: { serie: 'SER-002' } });
    expect(await validarVinculoHistorico(cliente, { placa: 'INV01' }, vinculo)).toBe('VINCULO_INCOMPATIBLE_CON_SERIE');
  });

  it('la ubicación aporta candidatos sin confirmar la identidad', async () => {
    const tx = { elemento: { findMany: jest.fn().mockResolvedValue([{ ...seleccionado, ubicacionActualId: otroId }]) } };
    const candidatos = await proponerIdentidadHistorica(tx as unknown as Prisma.TransactionClient, { placa: null, ubicacionId: otroId });
    expect(candidatos).toEqual([expect.objectContaining({ id: elementoId, coincidencias: ['ubicacion'] })]);
    expect(tx.elemento.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ OR: [{ ubicacionActualId: otroId }] }),
    }));
  });
});
