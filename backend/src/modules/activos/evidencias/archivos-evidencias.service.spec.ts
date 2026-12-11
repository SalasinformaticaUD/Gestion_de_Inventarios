import { ArchivosEvidenciasService } from './archivos-evidencias.service';
import type { PrismaService } from '../../../prisma/prisma.service';
import type { StorageService } from '../../../platform/storage/storage.service';
import type { ElementosService } from '../elementos/elementos.service';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';

const usuario: UsuarioCosmos = { id: 'actor', administrador: false, permisos: new Set(['ELEMENTO_EDITAR']),
  aulas: new Set(['aula']), bodegas: new Set() };

function escenario() {
  const prisma = { elemento: { findUnique: jest.fn().mockResolvedValue({ ubicacionActualId: 'aula' }) },
    evidencia: { findFirst: jest.fn().mockResolvedValue({ id: 'ev', archivoAlmacenadoId: 'f1',
      elemento: { ubicacionActualId: 'aula' }, archivoAlmacenado: { id: 'f1', tipo: 'EVIDENCIA', autorId: 'actor', mime: 'image/png' } }) } };
  const storage = { conRecuperacion: async (_entrada: unknown, fn: (id: string, confirmar: () => Promise<void>) => Promise<unknown>) => fn('reserva', async () => undefined),
    guardar: jest.fn().mockResolvedValue({ id: 'nuevo', nombreOriginal: 'a.png', mime: 'image/png' }),
    descartarNoAsociado: jest.fn().mockResolvedValue(undefined),
    leer: jest.fn().mockResolvedValue({ archivo: { id: 'f1' }, contenido: Buffer.from('binario') }) };
  const elementos = { agregarEvidencia: jest.fn().mockResolvedValue({ id: 'ev' }) };
  return { prisma, storage, elementos, service: new ArchivosEvidenciasService(prisma as unknown as PrismaService,
    storage as unknown as StorageService, elementos as unknown as ElementosService) };
}

describe('ArchivosEvidenciasService', () => {
  it('asocia el archivo guardado usando actor y metadatos del almacenamiento', async () => {
    const { service, elementos } = escenario();
    await service.cargar('e1', { buffer: Buffer.from('png'), originalname: 'a.png' }, usuario);
    expect(elementos.agregarEvidencia).toHaveBeenCalledWith('e1', {
      referenciaAlmacenamiento: 'nuevo', nombre: 'a.png', mime: 'image/png', actorId: 'actor',
    }, usuario);
  });
  it('compensa solo el archivo nuevo si la asociación transaccional falla', async () => {
    const { service, storage, elementos } = escenario();
    elementos.agregarEvidencia.mockRejectedValue(new Error('rollback'));
    await expect(service.cargar('e1', { buffer: Buffer.from('png'), originalname: 'a.png' }, usuario)).rejects.toThrow('rollback');
    expect(storage.descartarNoAsociado).toHaveBeenCalledWith('nuevo', 'actor');
  });
  it('rechaza ámbito ajeno antes de guardar un binario', async () => {
    const { service, prisma, storage } = escenario();
    prisma.elemento.findUnique.mockResolvedValue({ ubicacionActualId: 'otra' });
    await expect(service.cargar('e1', { buffer: Buffer.from('png'), originalname: 'a.png' }, usuario)).rejects.toThrow();
    expect(storage.guardar).not.toHaveBeenCalled();
  });
  it('recupera el contenido por la asociación y rechaza el archivo de otro autor', async () => {
    const { service, prisma, storage } = escenario();
    expect((await service.descargar('e1', 'ev', usuario)).contenido).toEqual(Buffer.from('binario'));
    expect(prisma.evidencia.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'ev', elementoId: 'e1' } }));
    storage.leer.mockClear();
    await expect(service.descargar('e1', 'ev', { ...usuario, id: 'ajeno' })).rejects.toThrow();
    expect(storage.leer).not.toHaveBeenCalled();
  });
});
