import { ConflictException } from '@nestjs/common';
import type { PrismaService } from '../../../prisma/prisma.service';
import type { AuditService } from '../../../platform/audit/audit.service';
import { EstadoResponsabilidad, EstadoUbicacion } from '../domain/estados';
import { ActivosApiService } from './activos-api.service';

const elemento = {
  id: 'e1', nombre: 'Monitor', placa: ' AB-123 ', placaNormalizada: 'AB123',
  ubicacionActualId: 'u1', estadoAdministrativo: 'VIGENTE',
  estadoOperativo: 'FUNCIONANDO', estadoObsolescencia: 'NO_DETERMINADA',
  estadoUbicacion: 'EN_TRANSITO', estadoResponsabilidad: 'PENDIENTE',
  vigenteHasta: null,
  vigenteDesde: new Date('2020-01-01T00:00:00Z'),
};

const detalle = {
  ...elemento,
  ubicacionActual: { id: 'u2', nombre: 'Aula 2' },
  asignacionesResponsable: [],
};

function servicio(prisma: object) {
  return new ActivosApiService(prisma as PrismaService, { registrar: jest.fn() } as unknown as AuditService);
}

describe('ActivosApiService', () => {
  it('consulta catálogos por conjuntos únicos con el cliente recibido e incluye históricos', async () => {
    const profesores = jest.fn().mockResolvedValue([{ id: 'p1', nombre: 'Profesor' }]);
    const ubicaciones = jest.fn().mockResolvedValue([{ id: 'u1', vigenteHasta: new Date() }]);
    const tx = { profesorResponsable: { findMany: profesores }, ubicacion: { findMany: ubicaciones } };
    const api = servicio({});
    await expect(api.profesoresPorIds(['p1', 'p1'], tx)).resolves.toEqual([{ id: 'p1', nombre: 'Profesor' }]);
    expect(profesores).toHaveBeenCalledWith(expect.objectContaining({ where: { id: { in: ['p1'] } } }));
    await expect(api.ubicacionesPorIds(['u1', 'u1'], tx)).resolves.toHaveLength(1);
    expect(ubicaciones).toHaveBeenCalledWith(expect.objectContaining({ where: { id: { in: ['u1'] } } }));
    await api.ubicacionesPorIds([], tx);
    expect(ubicaciones).toHaveBeenCalledTimes(1);
  });
  it('bloquea explícitamente el conjunto ordenado en la transacción recibida', async () => {
    const tx = { $queryRaw: jest.fn().mockResolvedValue([{ id: 'e1' }]) };
    await servicio({}).bloquearConjunto(['B', 'a', 'b'], tx);
    expect(tx.$queryRaw.mock.calls.map((call) => call[1])).toEqual(['a', 'b']);
    await expect(servicio({}).bloquearConjunto(['a'], undefined)).rejects.toThrow('transacción');
  });
  it('consulta por ids en el orden solicitado y omite los inexistentes', async () => {
    const findMany = jest.fn().mockResolvedValue([elemento, { ...elemento, id: 'e2' }]);
    const api = servicio({ elemento: { findMany } });
    const resultado = await api.resumenPorIds(['e2', 'ausente', 'e1']);
    expect(resultado.map((item) => item.id)).toEqual(['e2', 'e1']);
    expect(findMany).toHaveBeenCalledWith({ where: { id: { in: ['e2', 'ausente', 'e1'] } } });
  });

  it('expone únicamente ubicaciones vigentes mediante el contrato público', async () => {
    const findFirst = jest.fn().mockResolvedValue({ id: 'u1', nombre: 'Aula 101' });
    const resultado = await servicio({ ubicacion: { findFirst } }).ubicacionVigente('u1');
    expect(resultado).toEqual({ id: 'u1', nombre: 'Aula 101' });
    expect(findFirst).toHaveBeenCalledWith({
      where: { id: 'u1', vigenteHasta: null }, select: { id: true, nombre: true },
    });
  });

  it('consulta detalles por lote con el responsable vigente dentro de la transacción', async () => {
    const tx = { $queryRaw: jest.fn().mockResolvedValue([{ id: 'e1' }]), elemento: { findMany: jest.fn().mockResolvedValue([{
      ...detalle, id: 'e2', asignacionesResponsable: [{ profesorResponsable: { id: 'p1', nombre: 'Profesor' } }],
    }, detalle]) } };
    const resultado = await servicio({}).detallesPorIds(['e1', 'e2'], tx);
    expect(resultado.map((item) => item.id)).toEqual(['e1', 'e2']);
    expect(resultado[1].responsableActual?.id).toBe('p1');
    expect(tx.elemento.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: { in: ['e1', 'e2'] } },
    }));
  });

  it('busca la placa normalizada y conserva el valor original', async () => {
    const findMany = jest.fn().mockResolvedValue([elemento]);
    const api = servicio({ elemento: { findMany } });
    expect((await api.buscarPorPlaca('ab-123'))[0].placa).toBe(' AB-123 ');
    expect(findMany).toHaveBeenCalledWith({
      where: { placaNormalizada: 'AB123', vigenteHasta: null }, orderBy: { id: 'asc' },
    });
  });

  it('cambia ubicación y cierra el tramo anterior en la misma transacción', async () => {
    const anterior = { id: 'a1', vigenteDesde: new Date('2026-01-01') };
    const tx = { $queryRaw: jest.fn().mockResolvedValue([{ id: 'e1' }]),
      elemento: {
        findUnique: jest.fn().mockResolvedValue({ ...elemento, asignacionesUbicacion: [anterior] }),
        update: jest.fn().mockResolvedValue(elemento),
        findUniqueOrThrow: jest.fn().mockResolvedValue(detalle),
      },
      ubicacion: { findFirst: jest.fn().mockResolvedValue({ id: 'u2' }) },
      asignacionUbicacion: {
        update: jest.fn().mockResolvedValue(anterior), create: jest.fn().mockResolvedValue({ id: 'a2' }),
      },
    };
    const api = servicio({});
    await api.cambiarUbicacion({ elementoId: 'e1', ubicacionDestinoId: 'u2', fuente: 'MOVIMIENTO', fuenteId: 'm1', actorId: 'actor' }, tx);
    const cierre = tx.asignacionUbicacion.update.mock.calls[0][0].data.vigenteHasta as Date;
    const apertura = tx.asignacionUbicacion.create.mock.calls[0][0].data;
    expect(apertura.vigenteDesde).toEqual(cierre);
    expect(apertura).toMatchObject({ elementoId: 'e1', ubicacionId: 'u2', fuente: 'MOVIMIENTO', fuenteId: 'm1', actorId: 'actor' });
    expect(tx.elemento.update.mock.calls[0][0].data).toMatchObject({
      ubicacionActualId: 'u2', estadoUbicacion: 'EN_UBICACION',
      estadosHistoricos: { create: { fuente: 'MOVIMIENTO', fuenteId: 'm1', actorId: 'actor' } },
    });
  });

  it('rechaza responsabilidad confirmada sin profesor antes de escribir', async () => {
    const tx = { $queryRaw: jest.fn().mockResolvedValue([{ id: 'e1' }]),
      elemento: { findUnique: jest.fn().mockResolvedValue({ ...elemento, asignacionesResponsable: [] }) },
      asignacionResponsable: { create: jest.fn() },
    };
    const api = servicio({});
    await expect(api.cambiarResponsabilidad({
      elementoId: 'e1', profesorResponsableDestinoId: null,
      estadoResponsabilidad: EstadoResponsabilidad.CONFIRMADO,
      fuente: 'CONCILIACION', fuenteId: 'c1', actorId: 'actor',
    }, tx)).rejects.toBeInstanceOf(ConflictException);
    expect(tx.asignacionResponsable.create).not.toHaveBeenCalled();
  });

  it('usa la fecha firmada al cerrar y abrir asignaciones de responsabilidad', async () => {
    const fecha = new Date('2026-10-20T12:00:00Z');
    const anterior = { id: 'r1', profesorResponsableId: 'p1', vigenteDesde: new Date('2026-01-01') };
    const tx = { $queryRaw: jest.fn().mockResolvedValue([{ id: 'e1' }]),
      elemento: {
        findUnique: jest.fn().mockResolvedValue({ ...elemento, asignacionesResponsable: [anterior] }),
        update: jest.fn().mockResolvedValue(elemento),
        findUniqueOrThrow: jest.fn().mockResolvedValue(detalle),
      },
      profesorResponsable: { findUnique: jest.fn().mockResolvedValue({ id: 'p2' }) },
      asignacionResponsable: { update: jest.fn(), create: jest.fn() },
    };
    await servicio({}).cambiarResponsabilidad({
      elementoId: 'e1', profesorResponsableAnteriorId: 'p1', profesorResponsableDestinoId: 'p2',
      estadoResponsabilidad: EstadoResponsabilidad.CONFIRMADO,
      fuente: 'TRASPASO', fuenteId: 't1', actorId: 'actor', fechaEfectiva: fecha,
    }, tx);
    expect(tx.asignacionResponsable.update.mock.calls[0][0].data.vigenteHasta).toEqual(fecha);
    expect(tx.asignacionResponsable.create.mock.calls[0][0].data).toMatchObject({
      vigenteDesde: fecha, profesorResponsableId: 'p2', fuente: 'TRASPASO', fuenteId: 't1',
    });
  });

  it('rechaza una fecha firmada anterior a la asignación vigente', async () => {
    const tx = { $queryRaw: jest.fn().mockResolvedValue([{ id: 'e1' }]),
      elemento: { findUnique: jest.fn().mockResolvedValue({ ...elemento, asignacionesResponsable: [{
        id: 'r1', profesorResponsableId: 'p1', vigenteDesde: new Date('2026-10-20'),
      }] }) },
      profesorResponsable: { findUnique: jest.fn().mockResolvedValue({ id: 'p2' }) },
      asignacionResponsable: { update: jest.fn(), create: jest.fn() },
    };
    await expect(servicio({}).cambiarResponsabilidad({
      elementoId: 'e1', profesorResponsableAnteriorId: 'p1', profesorResponsableDestinoId: 'p2',
      estadoResponsabilidad: EstadoResponsabilidad.CONFIRMADO,
      fuente: 'TRASPASO', fuenteId: 't1', actorId: 'actor', fechaEfectiva: new Date('2026-10-19'),
    }, tx)).rejects.toBeInstanceOf(ConflictException);
    expect(tx.asignacionResponsable.update).not.toHaveBeenCalled();
  });

  it('registra el tránsito sin cerrar la asignación física', async () => {
    const tx = { $queryRaw: jest.fn().mockResolvedValue([{ id: 'e1' }]), elemento: {
      findUnique: jest.fn().mockResolvedValue({ ...elemento, estadoUbicacion: 'EN_UBICACION' }),
      update: jest.fn(), findUniqueOrThrow: jest.fn().mockResolvedValue(detalle),
    } };
    await servicio({}).cambiarEstadoUbicacion({
      elementoId: 'e1', estadoDestino: EstadoUbicacion.EN_TRANSITO,
      fuenteId: 'm1', actorId: 'actor',
    }, tx);
    expect(tx.elemento.update.mock.calls[0][0].data).toMatchObject({
      estadoUbicacion: 'EN_TRANSITO',
      estadosHistoricos: { create: { fuente: 'MOVIMIENTO_INTERNO', fuenteId: 'm1' } },
    });
    expect(tx.elemento.update.mock.calls[0][0].data.asignacionesUbicacion).toBeUndefined();
  });

  it('registra la baja y su historial con la fuente recibida', async () => {
    const tx = { $queryRaw: jest.fn().mockResolvedValue([{ id: 'e1' }]), elemento: {
      findUnique: jest.fn().mockResolvedValue(elemento),
      update: jest.fn().mockResolvedValue(elemento),
      findUniqueOrThrow: jest.fn().mockResolvedValue(detalle),
    } };
    await servicio({}).cambiarVigencia('e1', false, 'b1', 'actor', tx);
    expect(tx.elemento.update.mock.calls[0][0].data).toMatchObject({
      estadoAdministrativo: 'DADO_DE_BAJA',
      estadosHistoricos: { create: { fuente: 'BAJA', fuenteId: 'b1', actorId: 'actor' } },
    });
  });
});
