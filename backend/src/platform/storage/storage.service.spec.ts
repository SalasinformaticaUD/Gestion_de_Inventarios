import { BadRequestException, ForbiddenException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TipoArchivo } from '@prisma/client';
import { access, mkdtemp, rm, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { PrismaService } from '../../prisma/prisma.service';
import { StorageService } from './storage.service';

describe('StorageService', () => {
  let root: string;
  let service: StorageService;
  let rows: Map<string, Record<string, unknown>>;
  let allowed: boolean;

  const png = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010802000000', 'hex');
  const input = { tipo: TipoArchivo.EVIDENCIA, contenido: png, nombreOriginal: 'prueba.png', autorId: 'actor-1' };

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'inventarios-storage-'));
    rows = new Map();
    allowed = false;
    const archivos = {
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          const row = { ...data, creadoEn: new Date() };
          rows.set(data.id as string, row);
          return row;
        }),
        findUnique: jest.fn(async ({ where }: { where: { id: string } }) => rows.get(where.id) ?? null),
        delete: jest.fn(async ({ where }: { where: { id: string; autorId: string } }) => {
          const row = rows.get(where.id);
          if (!row || row.autorId !== where.autorId) throw new Error('Archivo no disponible');
          rows.delete(where.id);
          return row;
        }),
    };
    const prisma = {
      archivoAlmacenado: archivos,
      $transaction: async (operacion: (tx: unknown) => Promise<unknown>) => operacion({ archivoAlmacenado: archivos }),
    } as unknown as PrismaService;
    const config = { get: (key: string) => ({ STORAGE_ROOT: root, MAX_FILE_SIZE_MB: 1 })[key as 'STORAGE_ROOT' | 'MAX_FILE_SIZE_MB'] } as ConfigService;
    service = new StorageService(prisma, config, { puedeLeer: async () => allowed });
  });

  afterEach(async () => { await rm(root, { recursive: true, force: true }); });

  it('guarda metadatos, admite huellas iguales y exige autorización para leer', async () => {
    const first = await service.guardar(input);
    const second = await service.guardar(input);
    expect(first.id).not.toBe(second.id);
    expect(first.sha256).toBe(second.sha256);
    expect(first.mime).toBe('image/png');
    await expect(service.leer(first.id, 'otro')).rejects.toBeInstanceOf(ForbiddenException);
    allowed = true;
    expect((await service.leer(first.id, 'actor-1')).contenido).toEqual(png);
  });

  it('compensa un archivo nuevo sin eliminar otro binario preexistente', async () => {
    const previo = await service.guardar(input);
    const nuevo = await service.guardar(input);
    await service.descartarNoAsociado(nuevo.id, 'actor-1');
    expect(rows.has(nuevo.id)).toBe(false);
    await expect(access(resolve(root, nuevo.rutaLogica))).rejects.toBeDefined();
    allowed = true;
    expect((await service.leer(previo.id, 'actor-1')).contenido).toEqual(png);
  });

  it('rechaza extensión incongruente y nombre con ruta', async () => {
    await expect(service.guardar({ ...input, nombreOriginal: 'falso.pdf' })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.guardar({ ...input, nombreOriginal: '../prueba.png' })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('señala un archivo físico perdido sin devolver otra ruta', async () => {
    const archivo = await service.guardar(input);
    allowed = true;
    await unlink(resolve(root, archivo.rutaLogica));
    await expect(service.leer(archivo.id, 'actor-1')).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('rechaza un archivo alterado después del registro', async () => {
    const archivo = await service.guardar(input);
    allowed = true;
    await writeFile(resolve(root, archivo.rutaLogica), 'contenido cambiado');
    await expect(service.leer(archivo.id, 'actor-1')).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('no persiste metadatos si el almacenamiento físico falla', async () => {
    const blockedRoot = join(root, 'ruta-ocupada');
    await writeFile(blockedRoot, 'bloqueo');
    const config = { get: (key: string) => ({ STORAGE_ROOT: blockedRoot, MAX_FILE_SIZE_MB: 1 })[key as 'STORAGE_ROOT' | 'MAX_FILE_SIZE_MB'] } as ConfigService;
    const failing = new StorageService({ archivoAlmacenado: { create: jest.fn() } } as unknown as PrismaService, config, { puedeLeer: async () => true });
    await expect(failing.guardar(input)).rejects.toThrow();
    expect(rows.size).toBe(0);
  });
});
