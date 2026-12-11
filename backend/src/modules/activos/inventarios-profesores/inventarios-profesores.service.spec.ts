import { PrismaService } from '../../../prisma/prisma.service';
import { AuditService } from '../../../platform/audit/audit.service';
import { InventariosProfesoresService } from './inventarios-profesores.service';
import { parsearCreateInventarioProfesor } from './dto/inventario-profesor.dto';

describe('InventariosProfesoresService', () => {
  const archivoId = '11111111-1111-4111-8111-111111111111';
  const registrarAuditoria = jest.fn().mockResolvedValue(undefined);
  const audit = { registrar: registrarAuditoria } as unknown as AuditService;
  it('vence la instantánea vigente y crea una nueva versión inmutable', async () => {
    const creado = {
      id: 'inventario-2', profesorResponsableId: 'profesor-1', version: 2,
      referenciaArchivo: archivoId, fechaFuente: new Date('2026-10-02'),
      fechaCarga: new Date('2026-10-03'), autorId: 'usuario-1', vigenteHasta: null,
    };
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'profesor-1' }]),
      archivoAlmacenado: { findFirst: jest.fn().mockResolvedValue({ id: archivoId }) },
      inventarioProfesor: {
        findFirst: jest.fn().mockResolvedValue({ id: 'inventario-1', version: 1, vigenteHasta: null, fechaCarga: new Date('2026-10-01') }),
        update: jest.fn().mockResolvedValue({}),
        create: jest.fn().mockResolvedValue(creado),
      },
    };
    const prisma = { $transaction: jest.fn(async (operacion: (actual: typeof tx) => Promise<unknown>) => operacion(tx)) } as unknown as PrismaService;
    const resultado = await new InventariosProfesoresService(prisma, audit).registrar({
      profesorResponsableId: 'profesor-1', referenciaArchivo: archivoId,
      fechaFuente: new Date('2026-10-02'), actorId: 'usuario-1',
      filas: [{ numeroFila: 1, placa: 'AB-123', descripcionLiteral: 'Equipo' }],
    });
    expect(resultado.version).toBe(2);
    expect(resultado.autorId).toBe('usuario-1');
    expect(tx.inventarioProfesor.update).toHaveBeenCalledTimes(1);
    expect(tx.inventarioProfesor.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        autorId: 'usuario-1',
        referenciaArchivo: archivoId,
        archivoOriginalId: archivoId,
      }),
    }));
    const buscarArchivo = tx.archivoAlmacenado.findFirst;
    expect(buscarArchivo).toHaveBeenCalledWith({ where: { id: archivoId, tipo: 'IMPORTACION', autorId: 'usuario-1' }, select: { id: true } });
    expect(registrarAuditoria).toHaveBeenCalledWith(expect.objectContaining({ accion: 'IMPORT', entidadId: 'inventario-2' }), tx);
  });

  it('rechaza un archivo inexistente antes de vencer la versión vigente', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'profesor-1' }]),
      archivoAlmacenado: { findFirst: jest.fn().mockResolvedValue(null) },
      inventarioProfesor: { findFirst: jest.fn(), update: jest.fn(), create: jest.fn() },
    };
    const prisma = { $transaction: jest.fn(async (operacion: (actual: typeof tx) => Promise<unknown>) => operacion(tx)) } as unknown as PrismaService;
    await expect(new InventariosProfesoresService(prisma, audit).registrar({ profesorResponsableId: 'profesor-1', referenciaArchivo: archivoId, fechaFuente: new Date('2026-10-02'), actorId: 'usuario-1', filas: [] })).rejects.toMatchObject({ response: { codigo: 'ARCHIVO_IMPORTACION_NO_ENCONTRADO' } });
    expect(tx.inventarioProfesor.update).not.toHaveBeenCalled();
    expect(tx.inventarioProfesor.create).not.toHaveBeenCalled();
  });

  it('no permite asociar un UUID ajeno ni vencer versiones al rechazarlo', async () => {
    const findFirst = jest.fn().mockImplementation(async ({ where }) => where.autorId === 'propietario' ? { id: archivoId } : null);
    const update = jest.fn();
    const tx = { $queryRaw: jest.fn().mockResolvedValue([{ id: 'p' }]), archivoAlmacenado: { findFirst },
      inventarioProfesor: { update, create: jest.fn() } };
    const prisma = { $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(tx) } as unknown as PrismaService;
    await expect(new InventariosProfesoresService(prisma, audit).registrar({ profesorResponsableId: 'p',
      referenciaArchivo: archivoId, fechaFuente: new Date(), actorId: 'ajeno', filas: [] }))
      .rejects.toMatchObject({ response: { codigo: 'ARCHIVO_IMPORTACION_NO_ENCONTRADO' } });
    expect(update).not.toHaveBeenCalled();
  });

  it('cierra la versión después de su fecha de carga aunque el reloj esté retrasado', async () => {
    const fechaCarga = new Date(Date.now() + 10000);
    const tx = { $queryRaw: jest.fn().mockResolvedValue([{ id: 'p' }]),
      archivoAlmacenado: { findFirst: jest.fn().mockResolvedValue({ id: archivoId }) },
      inventarioProfesor: { findFirst: jest.fn().mockResolvedValue({ id: 'i1', version: 1, vigenteHasta: null, fechaCarga }),
        update: jest.fn(), create: jest.fn().mockResolvedValue({ id: 'i2' }) } };
    const prisma = { $transaction: async (operacion: (cliente: typeof tx) => Promise<unknown>) => operacion(tx) } as unknown as PrismaService;
    await new InventariosProfesoresService(prisma, audit).registrar({ profesorResponsableId: 'p', referenciaArchivo: archivoId,
      fechaFuente: new Date('2026-01-01'), actorId: 'actor', filas: [] });
    const cierre = tx.inventarioProfesor.update.mock.calls[0][0].data.vigenteHasta as Date;
    expect(cierre.getTime()).toBeGreaterThan(fechaCarga.getTime());
    expect(tx.inventarioProfesor.create.mock.calls[0][0].data.fechaCarga).toEqual(cierre);
  });

  it('conserva espacios de la descripción literal de la fuente', () => {
    const dto = parsearCreateInventarioProfesor({
      profesorResponsableId: 'profesor-1', referenciaArchivo: 'fuente.xlsx', fechaFuente: '2026-10-02', actorId: 'usuario-1',
      filas: [{ numeroFila: 1, descripcionLiteral: '  Equipo   de  cómputo  ' }],
    });
    expect(dto.filas[0]?.descripcionLiteral).toBe('  Equipo   de  cómputo  ');
  });

  it('consulta las dos versiones oficiales de un profesor sin alterar su historial', async () => {
    const inventarios = [
      { id: 'inventario-2', profesorResponsableId: 'profesor-1', version: 2, referenciaArchivo: 'octubre.xlsx', fechaFuente: new Date('2026-10-02'), fechaCarga: new Date('2026-10-03'), autorId: 'usuario-1', vigenteHasta: null },
      { id: 'inventario-1', profesorResponsableId: 'profesor-1', version: 1, referenciaArchivo: 'septiembre.xlsx', fechaFuente: new Date('2026-09-02'), fechaCarga: new Date('2026-09-03'), autorId: 'usuario-1', vigenteHasta: new Date('2026-10-03') },
    ];
    const buscarInventarios = jest.fn().mockResolvedValue(inventarios);
    const prisma = {
      profesorResponsable: { findUnique: jest.fn().mockResolvedValue({ id: 'profesor-1' }) },
      inventarioProfesor: { findMany: buscarInventarios },
    } as unknown as PrismaService;

    const resultado = await new InventariosProfesoresService(prisma, audit).listarPorProfesor('profesor-1');

    expect(resultado).toEqual(inventarios);
    expect(buscarInventarios).toHaveBeenCalledWith(expect.objectContaining({
      where: { profesorResponsableId: 'profesor-1' },
      orderBy: { version: 'desc' },
    }));
  });

  it('busca una placa con cero, una y múltiples coincidencias', async () => {
    const coincidencia = {
      id: 'fila-1', inventarioProfesorId: 'inventario-1', numeroFila: 8,
      placa: 'AB-123', placaNormalizada: 'AB123', descripcionLiteral: 'Equipo',
      inventarioProfesor: { version: 1, fechaFuente: new Date('2026-10-01'), profesorResponsable: { id: 'p1', nombre: 'Profesora' } },
    };
    const buscarFilas = jest.fn()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([coincidencia])
      .mockResolvedValueOnce([coincidencia, { ...coincidencia, id: 'fila-2', inventarioProfesorId: 'inventario-2', numeroFila: 3 }]);
    const prisma = {
      filaInventarioProfesor: {
        findMany: buscarFilas,
      },
    } as unknown as PrismaService;
    const service = new InventariosProfesoresService(prisma, audit);

    await expect(service.buscarPlaca('SIN-000')).resolves.toEqual([]);
    await expect(service.buscarPlaca('ab-123')).resolves.toEqual([coincidencia]);
    await expect(service.buscarPlaca('AB 123')).resolves.toHaveLength(2);
    expect(buscarFilas).toHaveBeenNthCalledWith(2, expect.objectContaining({
      where: { placaNormalizada: 'AB123', inventarioProfesor: { vigenteHasta: null } },
      select: expect.objectContaining({ inventarioProfesor: { select: { version: true, fechaFuente: true, profesorResponsable: { select: { id: true, nombre: true } } } } }),
    }));
  });
});
