import { PrismaService } from '../../../prisma/prisma.service';
import { LaiService } from './lai.service';

describe('LaiService', () => {
  it('previsualiza el aula a la fecha de corte con descripción oficial y advertencias', async () => {
    const corte = new Date('2026-10-20T12:00:00.000Z');
    const buscarElementos = jest.fn().mockResolvedValue([
      {
        id: 'elemento-1', nombre: 'Nombre operativo', placa: 'AB-123',
        placaNormalizada: 'AB123', vigenteDesde: new Date('2026-01-01'), vigenteHasta: null,
        asignacionesUbicacion: [{
          ubicacionId: 'aula-1', vigenteDesde: new Date('2026-01-01'), vigenteHasta: null,
        }],
        asignacionesResponsable: [{
          estado: 'CONFIRMADO',
          profesorResponsable: { id: 'profesor-1', nombre: 'Ada Lovelace' },
        }],
      },
      {
        id: 'elemento-2', nombre: 'Mesa', placa: null,
        placaNormalizada: null, vigenteDesde: new Date('2026-01-01'), vigenteHasta: null,
        asignacionesUbicacion: [{
          ubicacionId: 'aula-1', vigenteDesde: new Date('2026-01-01'), vigenteHasta: null,
        }],
        asignacionesResponsable: [],
      },
    ]);
    const buscarFilas = jest.fn().mockResolvedValue([{ placaNormalizada: 'AB123', descripcionLiteral: '  Descripción oficial  ', inventarioProfesor: { profesorResponsableId: 'profesor-1' } }]);
    const tx = {
      ubicacion: { findFirst: jest.fn().mockResolvedValue({ id: 'aula-1' }) },
      elemento: { findMany: buscarElementos },
      filaInventarioProfesor: { findMany: buscarFilas },
    };
    const prisma = { $transaction: jest.fn(async (operacion: (cliente: typeof tx) => Promise<unknown>) => operacion(tx)) } as unknown as PrismaService;

    const resultado = await new LaiService(prisma).previsualizar('aula-1', corte);

    expect(resultado.filas).toEqual([
      expect.objectContaining({
        descripcion: { valor: '  Descripción oficial  ', fuente: 'INVENTARIO_OFICIAL' },
        profesorResponsable: { valor: 'Ada Lovelace', fuente: 'RESPONSABILIDAD_CONFIRMADA' },
      }),
      expect.objectContaining({ placa: { valor: '', fuente: 'NO_DISPONIBLE' } }),
    ]);
    expect(resultado.advertencias.map((alerta) => alerta.codigo))
      .toEqual(expect.arrayContaining(['SIN_PLACA', 'RESPONSABILIDAD_NO_CONFIRMADA']));
    expect(JSON.stringify(resultado)).not.toContain('elemento-1');
    expect(buscarElementos).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        asignacionesUbicacion: { some: expect.objectContaining({ ubicacionId: 'aula-1' }) },
      }),
    }));
    expect(buscarFilas).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        inventarioProfesor: expect.objectContaining({
          profesorResponsableId: { in: ['profesor-1'] },
          fechaCarga: { lte: corte },
        }),
      }),
    }));
    expect(buscarFilas).toHaveBeenCalledTimes(1);
  });

  it('no elige arbitrariamente entre dos descripciones oficiales de la misma placa', async () => {
    const corte = new Date('2026-10-20T12:00:00.000Z');
    const tx = {
      ubicacion: { findFirst: jest.fn().mockResolvedValue({ id: 'aula-1' }) },
      elemento: { findMany: jest.fn().mockResolvedValue([{
        id: 'elemento-1', nombre: 'Nombre operativo', placa: 'AB-123', placaNormalizada: 'AB123',
        vigenteDesde: new Date('2026-01-01'), vigenteHasta: null,
        asignacionesUbicacion: [{ ubicacionId: 'aula-1', vigenteDesde: new Date('2026-01-01'), vigenteHasta: null }],
        asignacionesResponsable: [{ estado: 'CONFIRMADO', profesorResponsable: { id: 'profesor-1', nombre: 'Ada' } }],
      }]) },
      filaInventarioProfesor: { findMany: jest.fn().mockResolvedValue([
        { placaNormalizada: 'AB123', descripcionLiteral: 'Descripción A', inventarioProfesor: { profesorResponsableId: 'profesor-1' } },
        { placaNormalizada: 'AB123', descripcionLiteral: 'Descripción B', inventarioProfesor: { profesorResponsableId: 'profesor-1' } },
      ]) },
    };
    const prisma = { $transaction: jest.fn(async (operacion: (cliente: typeof tx) => Promise<unknown>) => operacion(tx)) } as unknown as PrismaService;
    const resultado = await new LaiService(prisma).previsualizar('aula-1', corte);
    expect(resultado.filas[0]?.descripcion).toEqual({ valor: '', fuente: 'NO_DISPONIBLE' });
    expect(resultado.advertencias).toContainEqual({
      codigo: 'DESCRIPCION_OFICIAL_AMBIGUA', filas: [1], placaNormalizada: 'AB123',
    });
  });

  it('asocia las descripciones del lote al profesor y placa correctos', async () => {
    const corte = new Date('2026-10-20T12:00:00.000Z');
    const base = { nombre: 'Equipo', vigenteDesde: new Date('2026-01-01'), vigenteHasta: null,
      asignacionesUbicacion: [{ ubicacionId: 'aula-1', vigenteDesde: new Date('2026-01-01'), vigenteHasta: null }] };
    const tx = {
      ubicacion: { findFirst: jest.fn().mockResolvedValue({ id: 'aula-1' }) },
      elemento: { findMany: jest.fn().mockResolvedValue([
        { ...base, id: 'elemento-1', placa: 'AB-123', placaNormalizada: 'AB123',
          asignacionesResponsable: [{ estado: 'CONFIRMADO', profesorResponsable: { id: 'profesor-1', nombre: 'Ada' } }] },
        { ...base, id: 'elemento-2', placa: 'CD-456', placaNormalizada: 'CD456',
          asignacionesResponsable: [{ estado: 'CONFIRMADO', profesorResponsable: { id: 'profesor-2', nombre: 'Grace' } }] },
      ]) },
      filaInventarioProfesor: { findMany: jest.fn().mockResolvedValue([
        { placaNormalizada: 'CD456', descripcionLiteral: 'Descripción de Grace', inventarioProfesor: { profesorResponsableId: 'profesor-2' } },
        { placaNormalizada: 'AB123', descripcionLiteral: 'Descripción de Ada', inventarioProfesor: { profesorResponsableId: 'profesor-1' } },
      ]) },
    };
    const ejecutarTransaccion = jest.fn(async (operacion: (cliente: typeof tx) => Promise<unknown>) => operacion(tx));
    const prisma = { $transaction: ejecutarTransaccion } as unknown as PrismaService;
    const resultado = await new LaiService(prisma).previsualizar('aula-1', corte);
    expect(resultado.filas.map((fila) => fila.descripcion.valor)).toEqual(['Descripción de Ada', 'Descripción de Grace']);
    expect(tx.filaInventarioProfesor.findMany).toHaveBeenCalledTimes(1);
    expect(ejecutarTransaccion).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: 'RepeatableRead' });
  });
});
