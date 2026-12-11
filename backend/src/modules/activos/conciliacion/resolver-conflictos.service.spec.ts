import { ConflictException } from '@nestjs/common';
import type { PrismaService } from '../../../prisma/prisma.service';
import type { AuditService } from '../../../platform/audit/audit.service';
import type { AlertasService } from '../../../platform/alertas/alertas.service';
import type { ActivosApi } from '../contracts/activos-api';
import { EstadoResponsabilidad } from '../contracts/activos-api';
import { ResolverConflictosService } from './resolver-conflictos.service';

const elemento = {
  id: 'e1', estadoAdministrativo: 'VIGENTE',
  estados: { responsabilidad: EstadoResponsabilidad.INCONSISTENCIA },
  responsableActual: null,
};

describe('ResolverConflictosService', () => {
  it('resuelve con fuente, justificación y auditoría en la misma transacción', async () => {
    const tx = { $queryRaw: jest.fn().mockResolvedValue([{ id: 'e1' }]), alertaCondicion: { findUnique: jest.fn().mockResolvedValue(null) } };
    const prisma = { $transaction: jest.fn((operacion: (cliente: object) => unknown) => operacion(tx)) } as unknown as PrismaService;
    const cambiarResponsabilidad = jest.fn().mockResolvedValue({});
    const activos = {
      detallesPorIds: jest.fn().mockResolvedValue([elemento]),
      cambiarResponsabilidad,
    } as unknown as ActivosApi;
    const registrar = jest.fn();
    const audit = { registrar } as unknown as AuditService;
    const sincronizarConciliacion = jest.fn();
    const alertas = { sincronizarConciliacion } as unknown as AlertasService;
    const resultado = await new ResolverConflictosService(prisma, activos, audit, alertas).resolver('e1', {
      profesorResponsableId: 'p2', justificacion: ' Acta firmada ', actorId: 'actor',
    });
    expect(cambiarResponsabilidad).toHaveBeenCalledWith(expect.objectContaining({
      elementoId: 'e1', profesorResponsableDestinoId: 'p2', fuente: 'RESOLUCION_MANUAL',
      estadoResponsabilidad: EstadoResponsabilidad.CONFIRMADO,
      fuenteId: resultado.fuenteId,
    }), tx);
    expect(registrar).toHaveBeenCalledWith(expect.objectContaining({
      accion: 'RESOLVE', valoresDespues: expect.objectContaining({ justificacion: 'Acta firmada' }),
    }), tx);
    expect(sincronizarConciliacion).toHaveBeenCalledWith('e1', null, 'GLOBAL',
      { reglaAplicada: 'RESOLUCION_MANUAL' }, 'actor', tx);
  });

  it('rechaza resolver un elemento sin conflicto', async () => {
    const tx = { $queryRaw: jest.fn().mockResolvedValue([{ id: 'e1' }]), alertaCondicion: { findUnique: jest.fn().mockResolvedValue(null) } };
    const prisma = { $transaction: jest.fn((operacion: (cliente: object) => unknown) => operacion(tx)) } as unknown as PrismaService;
    const cambiarResponsabilidad = jest.fn();
    const activos = {
      detallesPorIds: jest.fn().mockResolvedValue([{ ...elemento,
        estados: { responsabilidad: EstadoResponsabilidad.CONFIRMADO } }]),
      cambiarResponsabilidad,
    } as unknown as ActivosApi;
    const service = new ResolverConflictosService(prisma, activos, { registrar: jest.fn() } as unknown as AuditService,
      { sincronizarConciliacion: jest.fn() } as unknown as AlertasService);
    await expect(service.resolver('e1', {
      profesorResponsableId: 'p2', justificacion: 'Acta', actorId: 'actor',
    })).rejects.toBeInstanceOf(ConflictException);
    expect(cambiarResponsabilidad).not.toHaveBeenCalled();
  });

  it('permite resolver un conflicto temporal abierto aunque el traspaso siga confirmado', async () => {
    const tx = { $queryRaw: jest.fn().mockResolvedValue([{ id: 'e1' }]), alertaCondicion: { findUnique: jest.fn().mockResolvedValue({ estado: 'ABIERTA' }) } };
    const prisma = { $transaction: jest.fn((operacion: (cliente: typeof tx) => unknown) => operacion(tx)) } as unknown as PrismaService;
    const activos = {
      detallesPorIds: jest.fn().mockResolvedValue([{ ...elemento,
        estados: { responsabilidad: EstadoResponsabilidad.CONFIRMADO } }]),
      cambiarResponsabilidad: jest.fn(),
    } as unknown as ActivosApi;
    const sincronizarConciliacion = jest.fn();
    const service = new ResolverConflictosService(prisma, activos,
      { registrar: jest.fn() } as unknown as AuditService,
      { sincronizarConciliacion } as unknown as AlertasService);
    await expect(service.resolver('e1', {
      profesorResponsableId: 'p2', justificacion: 'Acta posterior', actorId: 'actor',
    })).resolves.toMatchObject({ estado: EstadoResponsabilidad.CONFIRMADO });
    expect(sincronizarConciliacion).toHaveBeenCalledWith('e1', null, 'GLOBAL',
      { reglaAplicada: 'RESOLUCION_MANUAL' }, 'actor', tx);
  });
});
