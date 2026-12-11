import { TipoUbicacion } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { UbicacionesService } from './ubicaciones.service';
import type { AuditService } from '../../../platform/audit/audit.service';
import { LaiService } from '../lai/lai.service';

describe('UbicacionesService', () => {
  it('pagina ubicaciones vigentes en orden estable', async () => {
    const findMany = jest.fn().mockResolvedValue([{ id: 'u1' }]);
    const count = jest.fn().mockResolvedValue(40);
    const prisma = { ubicacion: { findMany, count }, $transaction: async (consultas: Promise<unknown>[]) => Promise.all(consultas) } as unknown as PrismaService;
    await expect(new UbicacionesService(prisma).listar(2, 10)).resolves.toEqual({ items: [{ id: 'u1' }], total: 40, pagina: 2, tamano: 10 });
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 10, take: 10, orderBy: [{ tipo: 'asc' }, { nombre: 'asc' }, { id: 'asc' }] }));
  });
  it('aplica el ámbito antes de contar y paginar ubicaciones', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const count = jest.fn().mockResolvedValue(0);
    const prisma = { ubicacion: { findMany, count },
      $transaction: async (consultas: Promise<unknown>[]) => Promise.all(consultas) } as unknown as PrismaService;
    await new UbicacionesService(prisma).listar(1, 25, ['aula-1']);
    const where = { vigenteHasta: null, id: { in: ['aula-1'] } };
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where }));
    expect(count).toHaveBeenCalledWith({ where });
  });
  it('crea una ubicación vigente', async () => {
    const ubicacion = {
      id: '11111111-1111-4111-8111-111111111111',
      nombre: 'Aula 101',
      tipo: TipoUbicacion.AULA,
      vigenteDesde: new Date('2026-10-01T00:00:00.000Z'),
      vigenteHasta: null,
    };
    const tx = {
      ubicacion: { create: jest.fn().mockResolvedValue(ubicacion) },
    };
    const prisma = { $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(tx) } as unknown as PrismaService;

    await expect(new UbicacionesService(prisma).crear({ nombre: 'Aula 101', tipo: TipoUbicacion.AULA }))
      .resolves.toEqual(ubicacion);
  });
  it('audita la modificación con el actor autenticado dentro de la misma transacción y propaga el fallo', async () => {
    const tx = { $queryRaw: jest.fn().mockResolvedValue([{ id: 'u1' }]), ubicacion: {
      findFirst: jest.fn().mockResolvedValue({ id: 'u1', nombre: 'Anterior', tipo: 'AULA' }),
      update: jest.fn().mockResolvedValue({ id: 'u1', nombre: 'Actual', tipo: 'AULA' }),
    } };
    const registrar = jest.fn().mockResolvedValue(undefined);
    const prisma = { $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(tx) } as unknown as PrismaService;
    const service = new UbicacionesService(prisma, { registrar } as unknown as AuditService);
    const usuario = { id: 'admin-real', administrador: true, permisos: new Set<string>(), aulas: new Set<string>(), bodegas: new Set<string>() };
    await service.actualizar('u1', { nombre: 'Actual' }, usuario);
    expect(registrar).toHaveBeenCalledWith(expect.objectContaining({ actorId: 'admin-real', entidad: 'Ubicacion',
      valoresAntes: { nombre: 'Anterior', tipo: 'AULA' }, valoresDespues: { nombre: 'Actual', tipo: 'AULA' } }), tx);
    registrar.mockRejectedValue(new Error('auditoría fallida'));
    await expect(service.actualizar('u1', { nombre: 'Actual' }, usuario)).rejects.toThrow('auditoría fallida');
  });
});

describe('Política aprobada de conservación del tipo de ubicación', () => {
  const id = '11111111-1111-4111-8111-111111111111';
  const usuario = { id: 'admin', administrador: true, permisos: new Set<string>(), aulas: new Set<string>(), bodegas: new Set<string>() };
  function escenario(referencia?: string) {
    const actual = { id, nombre: 'Aula histórica', tipo: TipoUbicacion.AULA, vigenteDesde: new Date('2026-01-01'), vigenteHasta: null };
    const orden: string[] = [];
    const tx = {
      $queryRaw: jest.fn(async (sql: TemplateStringsArray) => { if (sql.join('').includes('SELECT (')) return [{ enUso: ['trabajo', 'documento', 'lai'].includes(referencia ?? '') }]; orden.push('bloqueo'); return [{ id }]; }),
      ubicacion: {
        findFirst: jest.fn(async ({ where }: { where: { OR?: unknown[]; tipo?: string } }) => {
          orden.push('lectura');
          if (where.OR) return referencia === 'operativa' ? { id } : null;
          return where.tipo && where.tipo !== actual.tipo ? null : { ...actual };
        }),
        update: jest.fn(async ({ data }: { data: { nombre?: string; tipo?: TipoUbicacion } }) => Object.assign(actual, data)),
      },
      trabajo: { findFirst: jest.fn().mockResolvedValue(referencia === 'trabajo' ? { id } : null) },
      generacionDocumento: { findFirst: jest.fn().mockResolvedValue(referencia === 'documento' ? { id } : null) },
      generacionLai: { findFirst: jest.fn().mockResolvedValue(referencia === 'lai' ? { trabajoId: id } : null) },
      elemento: { findMany: jest.fn().mockResolvedValue([]) },
      filaInventarioProfesor: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const transaccion = jest.fn(async (fn: (cliente: typeof tx) => Promise<unknown>) => fn(tx));
    const prisma = { $transaction: transaccion } as unknown as PrismaService;
    const registrar = jest.fn().mockResolvedValue(undefined);
    return { tx, actual, orden, transaccion, registrar, prisma, service: new UbicacionesService(prisma, { registrar } as unknown as AuditService) };
  }
  it('corrige una ubicación sin uso, después del bloqueo y con auditoría en la transacción', async () => {
    const s = escenario();
    await expect(s.service.actualizar(id, { tipo: TipoUbicacion.LABORATORIO }, usuario)).resolves.toMatchObject({ tipo: 'LABORATORIO' });
    expect(s.orden[0]).toBe('bloqueo');
    expect(s.transaccion).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: 'ReadCommitted' });
    expect(s.registrar).toHaveBeenCalledWith(expect.objectContaining({ actorId: 'admin', valoresAntes: expect.objectContaining({ tipo: 'AULA' }), valoresDespues: expect.objectContaining({ tipo: 'LABORATORIO' }) }), s.tx);
  });
  it('comprueba existencia de elementos, períodos actuales/históricos, verificaciones y movimientos de cualquier estado', async () => {
    const s = escenario('operativa');
    await expect(s.service.actualizar(id, { tipo: TipoUbicacion.BODEGA }, usuario)).rejects.toMatchObject({ response: { codigo: 'UBICACION_TIPO_CON_REFERENCIAS' }, status: 409 });
    expect(s.tx.ubicacion.findFirst).toHaveBeenLastCalledWith({ where: { id, OR: [
      { elementosActuales: { some: {} } }, { asignacionesUbicacion: { some: {} } }, { verificaciones: { some: {} } }, { antecedentesLai: { some: {} } },
      { movimientosDestino: { some: {} } }, { movimientosOrigen: { some: {} } }, { movimientosFinal: { some: {} } },
    ] }, select: { id: true } });
    expect(s.tx.ubicacion.update).not.toHaveBeenCalled();
    expect(s.registrar).not.toHaveBeenCalled();
  });
  it.each(['trabajo', 'documento', 'lai'])('rechaza también referencias documentales persistentes: %s', async (referencia) => {
    const s = escenario(referencia);
    await expect(s.service.actualizar(id, { tipo: TipoUbicacion.BODEGA }, usuario)).rejects.toMatchObject({ status: 409 });
    expect(s.tx.ubicacion.update).not.toHaveBeenCalled();
  });
  it.each([{ nombre: 'Nuevo nombre' }, { nombre: 'Nuevo nombre', tipo: TipoUbicacion.AULA }])('permite renombrar y enviar el tipo actual aunque exista uso: %j', async (comando) => {
    const s = escenario('operativa');
    await expect(s.service.actualizar(id, comando, usuario)).resolves.toMatchObject({ nombre: 'Nuevo nombre', tipo: 'AULA' });
    expect(s.tx.ubicacion.findFirst).toHaveBeenCalledTimes(1);
    expect(s.tx.trabajo.findFirst).not.toHaveBeenCalled();
    expect(s.registrar).toHaveBeenCalledTimes(1);
  });
  it('rechaza íntegramente nombre y reclasificación, sin auditar una edición inexistente', async () => {
    const s = escenario('operativa');
    await expect(s.service.actualizar(id, { nombre: 'Nombre prohibido', tipo: TipoUbicacion.BODEGA }, usuario)).rejects.toMatchObject({ status: 409 });
    expect(s.actual).toMatchObject({ nombre: 'Aula histórica', tipo: 'AULA' });
    expect(s.tx.ubicacion.update).not.toHaveBeenCalled(); expect(s.registrar).not.toHaveBeenCalled();
  });
  it('conserva la consulta LAI para un corte anterior después del rechazo', async () => {
    const s = escenario('operativa'); const corte = new Date('2026-02-01');
    const lai = new LaiService(s.prisma);
    const anterior = await lai.previsualizar(id, corte);
    await expect(s.service.actualizar(id, { tipo: TipoUbicacion.BODEGA }, usuario)).rejects.toMatchObject({ status: 409 });
    expect(await lai.previsualizar(id, corte)).toEqual(anterior);
    expect(s.tx.elemento.findMany).toHaveBeenLastCalledWith(expect.objectContaining({ where: expect.objectContaining({ asignacionesUbicacion: { some: expect.objectContaining({ ubicacionId: id, vigenteDesde: { lte: corte } }) } }) }));
  });
  it('no confunde la auditoría del catálogo con uso operativo', async () => {
    const s = escenario();
    await s.service.actualizar(id, { nombre: 'Corrección previa' }, usuario);
    await expect(s.service.actualizar(id, { tipo: TipoUbicacion.OTRO }, usuario)).resolves.toMatchObject({ tipo: 'OTRO' });
    expect(s.registrar).toHaveBeenCalledTimes(2);
  });
});
