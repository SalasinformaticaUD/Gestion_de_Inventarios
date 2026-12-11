import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { HojasVidaService } from './hojas-vida.service';

const elemento = {
  id: 'elemento-1', nombre: 'Osciloscopio', placa: 'AB-123',
  estadoResponsabilidad: 'CONFIRMADO', estadoOperativo: 'FUNCIONANDO',
  ubicacionActual: { nombre: 'Aula 101' },
  asignacionesResponsable: [{
    profesorResponsableId: 'profesor-1',
    profesorResponsable: { id: 'profesor-1', nombre: 'Ada Lovelace' },
  }],
  grupoElementosSimilares: { fotografias: [] },
  mantenimientos: [{
    id: 'mantenimiento-importado',
    tipo: 'PREVENTIVO', descripcion: 'Limpieza', responsable: 'Técnico',
    resultado: 'Operativo', realizadoEn: new Date('2026-10-20T10:00:00.000Z'),
  }],
};

describe('HojasVidaService', () => {
  it('consulta elegibilidad en un aula vigente con fotografía pendiente', async () => {
    const buscar = jest.fn().mockResolvedValue([elemento, {
      ...elemento, id: 'elemento-2', placa: null,
    }]);
    const tx = {
      ubicacion: { findFirst: jest.fn().mockResolvedValue({ id: 'aula-1' }) },
      elemento: { findMany: buscar },
    };
    const prisma = { $transaction: jest.fn(async (operacion: (cliente: typeof tx) => Promise<unknown>) => operacion(tx)) } as unknown as PrismaService;

    const resultado = await new HojasVidaService(prisma).elegibles('aula-1');

    expect(resultado).toEqual([
      expect.objectContaining({
        elementoId: 'elemento-1',
        evaluacion: { elegible: true, causas: [], fotografiaPendiente: true },
      }),
      expect.objectContaining({
        elementoId: 'elemento-2',
        evaluacion: { elegible: false, causas: ['SIN_PLACA'], fotografiaPendiente: true },
      }),
    ]);
    expect(buscar).toHaveBeenCalledWith(expect.objectContaining({
      where: { ubicacionActualId: 'aula-1', estadoAdministrativo: 'VIGENTE', vigenteHasta: null },
    }));
  });

  it('usa ubicación y responsable vigentes, y conserva mantenimientos anteriores', async () => {
    const tx = {
      elemento: { findUnique: jest.fn().mockResolvedValue(elemento) },
    };
    const prisma = { $transaction: jest.fn(async (operacion: (cliente: typeof tx) => Promise<unknown>) => operacion(tx)) } as unknown as PrismaService;

    const resultado = await new HojasVidaService(prisma).elemento('elemento-1');

    expect(resultado.documento).toMatchObject({
      placa: 'AB-123', ubicacionActual: 'Aula 101',
      profesorResponsable: 'Ada Lovelace', fotografia: '',
      mantenimientos: [expect.objectContaining({ descripcion: 'Limpieza', mantenimientoId: 'mantenimiento-importado' })],
    });
    expect(resultado.evaluacion.fotografiaPendiente).toBe(true);
  });

  it('rechaza un elemento de otra aula dentro de la misma instantánea de lectura', async () => {
    const tx = { elemento: { findUnique: jest.fn().mockResolvedValue({
      ...elemento, ubicacionActualId: 'aula-2',
    }) } };
    const prisma = { $transaction: jest.fn(async (operacion: (cliente: typeof tx) => Promise<unknown>) => operacion(tx)) } as unknown as PrismaService;
    await expect(new HojasVidaService(prisma).elemento('elemento-1', ['aula-1']))
      .rejects.toMatchObject({ response: { codigo: 'AMBITO_AULA_INSUFICIENTE' } });
    expect(tx.elemento.findUnique).toHaveBeenCalledTimes(1);
  });

  it('rechaza aulas inexistentes', async () => {
    const tx = {
      ubicacion: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    const prisma = { $transaction: jest.fn(async (operacion: (cliente: typeof tx) => Promise<unknown>) => operacion(tx)) } as unknown as PrismaService;
    await expect(new HojasVidaService(prisma).elegibles('aula-inexistente'))
      .rejects.toBeInstanceOf(NotFoundException);
  });

  it('prepara un documento por elemento elegible y no bloquea la fotografía faltante', async () => {
    const buscar = jest.fn().mockResolvedValue([
      elemento,
      { ...elemento, id: 'elemento-2', placa: 'CD-456',
        grupoElementosSimilares: { fotografias: [{ referenciaAlmacenamiento: 'archivo-compartido' }] } },
      { ...elemento, id: 'elemento-3', placa: null },
    ]);
    const tx = {
      ubicacion: { findFirst: jest.fn().mockResolvedValue({ id: 'aula-1' }) },
      elemento: { findMany: buscar },
    };
    const prisma = { $transaction: jest.fn(async (operacion: (cliente: typeof tx) => Promise<unknown>) => operacion(tx)) } as unknown as PrismaService;
    const resultado = await new HojasVidaService(prisma).previsualizarLote('aula-1');
    expect(resultado.documentos).toHaveLength(2);
    expect(resultado.documentos[0]).toMatchObject({
      elementoId: 'elemento-1', fotografiaPendiente: true,
      documento: { fotografia: '' },
    });
    expect(resultado.documentos[1]).toMatchObject({
      elementoId: 'elemento-2', fotografiaPendiente: false,
      documento: { fotografia: 'archivo-compartido' },
    });
    expect(resultado.excluidos).toEqual([{ elementoId: 'elemento-3', causas: ['SIN_PLACA'] }]);
    expect(buscar).toHaveBeenCalledTimes(1);
  });
});
