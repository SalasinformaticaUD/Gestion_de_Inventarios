import { ArchivosFotografiasService } from './archivos-fotografias.service';
import type { PrismaService } from '../../../prisma/prisma.service';
import type { StorageService } from '../../../platform/storage/storage.service';
import type { GruposSimilaresService } from './grupos-similares.service';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';

const usuario: UsuarioCosmos = { id: 'autor', administrador: false, aulas: new Set(['aula']),
  permisos: new Set(['ELEMENTO_EDITAR', 'INVENTARIO_CONSULTAR']), bodegas: new Set() };
function escenario() {
  const prisma = { grupoElementosSimilares: { findUnique: jest.fn().mockResolvedValue({ elementos: [
    { ubicacionActualId: 'aula' }, { ubicacionActualId: 'aula' },
  ] }) }, fotografia: { findFirst: jest.fn().mockResolvedValue({ id: 'foto',
    archivoAlmacenado: { id: 'f1', tipo: 'FOTOGRAFIA', autorId: 'autor' } }) } };
  const storage = { conRecuperacion: async (_entrada: unknown, fn: (id: string, confirmar: () => Promise<void>) => Promise<unknown>) => fn('reserva', async () => undefined),
    guardar: jest.fn().mockResolvedValue({ id: 'nuevo', nombreOriginal: 'foto.png', mime: 'image/png' }),
    descartarNoAsociado: jest.fn().mockResolvedValue(undefined), leer: jest.fn().mockResolvedValue({ contenido: Buffer.from('png') }) };
  const grupos = { agregarFotografia: jest.fn().mockResolvedValue({ id: 'foto' }) };
  return { prisma, storage, grupos, service: new ArchivosFotografiasService({ ...prisma, $transaction: async (fn: (tx: typeof prisma) => Promise<unknown>) => fn(prisma) } as unknown as PrismaService,
    storage as unknown as StorageService, grupos as unknown as GruposSimilaresService) };
}
describe('Archivos de fotografías de grupos', () => {
  it('guarda un archivo para todo el grupo y asocia el actor real', async () => {
    const { service, storage, grupos } = escenario();
    await service.cargar('g1', { buffer: Buffer.from('png'), originalname: 'foto.png' }, usuario);
    expect(storage.guardar).toHaveBeenCalledTimes(1);
    expect(grupos.agregarFotografia).toHaveBeenCalledWith('g1', { referenciaAlmacenamiento: 'nuevo',
      nombre: 'foto.png', mime: 'image/png', actorId: 'autor' }, usuario);
  });
  it('rechaza un grupo con aula ajena antes de guardar', async () => {
    const { service, prisma, storage } = escenario();
    prisma.grupoElementosSimilares.findUnique.mockResolvedValue({ elementos: [{ ubicacionActualId: 'aula' }, { ubicacionActualId: 'ajena' }] });
    await expect(service.cargar('g1', { buffer: Buffer.from('png'), originalname: 'foto.png' }, usuario)).rejects.toThrow();
    expect(storage.guardar).not.toHaveBeenCalled();
  });
  it('compensa solo el nuevo archivo si falla la asociación o no es imagen', async () => {
    const { service, storage, grupos } = escenario();
    grupos.agregarFotografia.mockRejectedValue(new Error('rollback'));
    await expect(service.cargar('g1', { buffer: Buffer.from('png'), originalname: 'foto.png' }, usuario)).rejects.toThrow('rollback');
    expect(storage.descartarNoAsociado).toHaveBeenCalledWith('nuevo', 'autor');
    storage.guardar.mockResolvedValue({ id: 'otro-nuevo', nombreOriginal: 'foto.pdf', mime: 'application/pdf' });
    await expect(service.cargar('g1', { buffer: Buffer.from('pdf'), originalname: 'foto.pdf' }, usuario)).rejects.toThrow();
    expect(storage.descartarNoAsociado).toHaveBeenCalledWith('otro-nuevo', 'autor');
  });
  it('descarga por la relación real y rechaza otro autor', async () => {
    const { service, storage, prisma } = escenario();
    expect((await service.descargar('g1', 'foto', usuario)).contenido).toEqual(Buffer.from('png'));
    expect(prisma.fotografia.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ id: 'foto', grupoElementosSimilaresId: 'g1' }) }));
    storage.leer.mockClear();
    await expect(service.descargar('g1', 'foto', { ...usuario, id: 'ajeno' })).rejects.toThrow();
    expect(storage.leer).not.toHaveBeenCalled();
  });
});
