import { AuditService } from '../../../platform/audit/audit.service';
import { PrismaService } from '../../../prisma/prisma.service';
import { MantenimientosService } from './mantenimientos.service';
import { parsearCrearMantenimiento } from './mantenimientos.dto';
import { EstadoOperativo } from '../domain/estados';

describe('MantenimientosService', () => {
  it('registra mantenimiento, vincula evidencia y conserva la transición operativa', async () => {
    const creado = { id: 'mantenimiento-1', elementoId: 'elemento-1' };
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'elemento-1' }]),
      elemento: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'elemento-1', vigenteHasta: null, estadoAdministrativo: 'VIGENTE',
          estadoOperativo: 'DANADO', estadoObsolescencia: 'NO_DETERMINADA',
          estadoUbicacion: 'EN_UBICACION', estadoResponsabilidad: 'PENDIENTE',
        }),
        update: jest.fn().mockResolvedValue({}),
      },
      evidencia: { findMany: jest.fn().mockResolvedValue([{ id: 'evidencia-1' }]) },
      mantenimiento: { create: jest.fn().mockResolvedValue(creado) },
    };
    const prisma = {
      $transaction: async (operacion: (cliente: typeof tx) => Promise<unknown>) => operacion(tx),
    } as unknown as PrismaService;

    const resultado = await new MantenimientosService(prisma, { registrar: jest.fn().mockResolvedValue(undefined) } as unknown as AuditService).crear('elemento-1', {
      tipo: 'CORRECTIVO', descripcion: 'Cambio de fuente', responsable: 'Técnico',
      resultado: 'Operativo', realizadoEn: new Date('2026-10-20T10:00:00.000Z'),
      estadoOperativoResultante: EstadoOperativo.FUNCIONANDO,
      evidenciaIds: ['evidencia-1'], actorId: 'usuario-1',
    });

    expect(resultado).toBe(creado);
    expect(tx.mantenimiento.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        evidencias: { connect: [{ id: 'evidencia-1' }] },
      }),
    }));
    expect(tx.elemento.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        estadoOperativo: 'FUNCIONANDO',
        estadosHistoricos: { create: expect.objectContaining({
          fuente: 'MANTENIMIENTO', fuenteId: 'mantenimiento-1', actorId: 'usuario-1',
        }) },
      }),
    }));
  });

  it('rechaza fechas y estados inválidos antes de escribir', () => {
    expect(() => parsearCrearMantenimiento({
      tipo: 'CORRECTIVO', descripcion: 'Cambio de fuente', responsable: 'Técnico',
      realizadoEn: 'fecha inválida', actorId: 'usuario-1',
    })).toThrow();
  });
});
