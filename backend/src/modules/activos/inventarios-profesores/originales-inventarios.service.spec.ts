import { OriginalesInventariosService } from './originales-inventarios.service';
import type { PrismaService } from '../../../prisma/prisma.service';
import type { StorageService } from '../../../platform/storage/storage.service';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';

describe('Originales de versiones oficiales', () => {
  const usuario: UsuarioCosmos = { id: 'autor', administrador: false, permisos: new Set(['INVENTARIO_PROFESOR_GESTIONAR']), aulas: new Set(), bodegas: new Set() };
  it('recupera una versión anterior por su vínculo y rechaza a otro autor', async () => {
    const findUnique = jest.fn().mockResolvedValue({ id: 'i1', version: 1, vigenteHasta: new Date(),
      archivoOriginal: { id: 'f1', tipo: 'IMPORTACION', autorId: 'autor' } });
    const leer = jest.fn().mockResolvedValue({ contenido: Buffer.from('original') });
    const service = new OriginalesInventariosService({ inventarioProfesor: { findUnique } } as unknown as PrismaService,
      { leer } as unknown as StorageService);
    expect((await service.descargar('i1', usuario)).contenido).toEqual(Buffer.from('original'));
    expect(leer).toHaveBeenCalledWith('f1', 'autor', usuario);
    leer.mockClear();
    await expect(service.descargar('i1', { ...usuario, id: 'ajeno' })).rejects.toThrow();
    expect(leer).not.toHaveBeenCalled();
    expect((await service.metadatos('i1', { ...usuario, id: 'admin', administrador: true })).version).toBe(1);
  });
});
