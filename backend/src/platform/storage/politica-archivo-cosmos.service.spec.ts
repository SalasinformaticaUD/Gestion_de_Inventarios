import { PoliticaArchivoCosmosService } from './politica-archivo-cosmos.service';
import type { PrismaService } from '../../prisma/prisma.service';
import type { ArchivoMeta } from './storage.contract';
import type { UsuarioCosmos } from '../auth/auth.contract';

describe('Política de archivos de evidencias', () => {
  const archivo: ArchivoMeta = { id: 'f1', tipo: 'EVIDENCIA', autorId: 'actor', nombreOriginal: 'a.png',
    mime: 'image/png', extension: '.png', tamanoBytes: 1, sha256: 'hash', creadoEn: new Date() };
  const usuario: UsuarioCosmos = { id: 'actor', administrador: false, aulas: new Set(['aula']),
    permisos: new Set(['INVENTARIO_CONSULTAR']), bodegas: new Set() };
  it('exige asociación real, ámbito y autoría incluso por la descarga genérica', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const politica = new PoliticaArchivoCosmosService({ evidencia: { findMany } } as unknown as PrismaService);
    await expect(politica.puedeLeer('actor', archivo, usuario)).resolves.toBe(false);
    findMany.mockResolvedValue([{ elemento: { ubicacionActualId: 'otra' } }]);
    await expect(politica.puedeLeer('actor', archivo, usuario)).resolves.toBe(false);
    findMany.mockResolvedValue([{ elemento: { ubicacionActualId: 'aula' } }]);
    await expect(politica.puedeLeer('actor', archivo, usuario)).resolves.toBe(true);
    await expect(politica.puedeLeer('actor', { ...archivo, autorId: 'ajeno' }, usuario)).resolves.toBe(false);
  });

  it('comprueba los ámbitos del grupo al descargar fotografía por UUID', async () => {
    const findMany = jest.fn().mockResolvedValue([{ grupoElementosSimilares: { elementos: [
      { ubicacionActualId: 'aula' }, { ubicacionActualId: 'ajena' },
    ] } }]);
    const politica = new PoliticaArchivoCosmosService({ fotografia: { findMany } } as unknown as PrismaService);
    await expect(politica.puedeLeer('actor', { ...archivo, tipo: 'FOTOGRAFIA' }, usuario)).resolves.toBe(false);
    findMany.mockResolvedValue([{ grupoElementosSimilares: { elementos: [{ ubicacionActualId: 'aula' }] } }]);
    await expect(politica.puedeLeer('actor', { ...archivo, tipo: 'FOTOGRAFIA' }, usuario)).resolves.toBe(true);
  });
});
