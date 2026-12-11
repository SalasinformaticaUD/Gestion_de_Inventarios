import { AuditService } from '../../../platform/audit/audit.service';
import { PrismaService } from '../../../prisma/prisma.service';
import { GruposSimilaresService } from './grupos-similares.service';

describe('GruposSimilaresService', () => {
  it('rechaza asociar una fotografía ajena aunque el actor tenga ámbito del grupo', async () => {
    const archivoId = '11111111-1111-4111-8111-111111111111';
    const upsert = jest.fn();
    const findFirst = jest.fn().mockImplementation(async ({ where }) => where.autorId === 'propietario' ? {
      id: archivoId, nombreOriginal: 'foto.png', mime: 'image/png',
    } : null);
    const tx = { $queryRaw: jest.fn().mockResolvedValue([{ id: 'e1' }]),
      elemento: { findMany: jest.fn().mockResolvedValue([{ id: 'e1' }]) },
      grupoElementosSimilares: { findUnique: jest.fn().mockResolvedValue({ elementos: [{ ubicacionActualId: 'aula' }] }) },
      archivoAlmacenado: { findFirst }, fotografia: { upsert } };
    const prisma = { $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(tx) } as unknown as PrismaService;
    await expect(new GruposSimilaresService(prisma, { registrar: jest.fn().mockResolvedValue(undefined) } as unknown as AuditService).agregarFotografia('g1', {
      referenciaAlmacenamiento: archivoId, nombre: 'foto.png', mime: 'image/png', actorId: 'ajeno',
    }, { id: 'ajeno', administrador: false, aulas: new Set(['aula']), permisos: new Set(['ELEMENTO_EDITAR']), bodegas: new Set() }))
      .rejects.toMatchObject({ response: { codigo: 'FOTOGRAFIA_ALMACENADA_NO_ENCONTRADA' } });
    expect(findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: archivoId, tipo: 'FOTOGRAFIA', autorId: 'ajeno' } }));
    expect(upsert).not.toHaveBeenCalled();
  });
  it('agrupa elementos y guarda una sola fotografía para ambos', async () => {
    const archivoId = '11111111-1111-4111-8111-111111111111';
    const fotografia = { id: 'foto-1', grupoElementosSimilaresId: 'grupo-1' };
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'elemento-1' }]),
      elemento: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'elemento-1', grupoElementosSimilaresId: null },
          { id: 'elemento-2', grupoElementosSimilaresId: null },
        ]),
        updateMany: jest.fn().mockResolvedValue({ count: 2 }),
      },
      grupoElementosSimilares: {
        create: jest.fn().mockResolvedValue({ id: 'grupo-1', nombre: 'Osciloscopios', elementos: [] }),
        findUnique: jest.fn().mockResolvedValue({ id: 'grupo-1', elementos: [
          { ubicacionActualId: 'aula-1' }, { ubicacionActualId: 'aula-1' },
        ] }),
      },
      archivoAlmacenado: { findFirst: jest.fn().mockResolvedValue({
        id: archivoId, nombreOriginal: 'osciloscopio.jpg', mime: 'image/jpeg',
      }) },
      fotografia: { upsert: jest.fn().mockResolvedValue(fotografia) },
    };
    const prisma = {
      $transaction: async (operacion: (cliente: typeof tx) => Promise<unknown>) => operacion(tx),
    } as unknown as PrismaService;
    const service = new GruposSimilaresService(prisma, { registrar: jest.fn().mockResolvedValue(undefined) } as unknown as AuditService);

    const grupo = await service.crear('Osciloscopios', ['elemento-1', 'elemento-2']);
    const foto = await service.agregarFotografia('grupo-1', {
      referenciaAlmacenamiento: archivoId, nombre: 'osciloscopio.jpg',
      mime: 'image/jpeg', actorId: 'usuario-1',
    });

    expect(grupo.elementos).toEqual([{ id: 'elemento-1' }, { id: 'elemento-2' }]);
    expect(tx.elemento.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: { grupoElementosSimilaresId: 'grupo-1' },
    }));
    expect(foto).toBe(fotografia);
    expect(tx.fotografia.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { grupoElementosSimilaresId_archivoAlmacenadoId: {
        grupoElementosSimilaresId: 'grupo-1', archivoAlmacenadoId: archivoId,
      } },
    }));
  });
});
