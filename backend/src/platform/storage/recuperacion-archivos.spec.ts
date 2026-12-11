import { ConfigService } from '@nestjs/config';
import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { PrismaService } from '../../prisma/prisma.service';
import { StorageService } from './storage.service';

describe('Recuperación persistente de archivos asociados', () => {
  let root: string;
  const id = '11111111-1111-4111-8111-111111111111';
  const parametros = { archivoId: id, autorId: 'actor', rutaLogica: `evidencia/${id}.png` };
  beforeEach(async () => { root = await mkdtemp(join(tmpdir(), 'recuperar-archivo-')); });
  afterEach(async () => { await rm(root, { force: true, recursive: true }); });
  function escenario(asociado = false) {
    let archivo: object | null = { id, autorId: 'actor', rutaLogica: parametros.rutaLogica };
    const create = jest.fn().mockResolvedValue({ id });
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const update = jest.fn();
    const tx = { $queryRaw: jest.fn().mockResolvedValue([{ id }]), trabajo: { update }, archivoAlmacenado: {
      findUnique: jest.fn(async () => archivo),
      delete: jest.fn(async () => {
        if (asociado) throw new Prisma.PrismaClientKnownRequestError('FK', { code: 'P2003', clientVersion: 'test' });
        archivo = null;
        return {};
      }),
    } };
    const prisma = { trabajo: { create, updateMany },
      $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(tx) } as unknown as PrismaService;
    const config = { get: (clave: string) => clave === 'STORAGE_ROOT' ? root : 1 } as ConfigService;
    return { service: new StorageService(prisma, config, { puedeLeer: async () => false }), create, update, updateMany, tx };
  }
  async function binario() {
    await mkdir(join(root, 'evidencia'));
    await writeFile(join(root, parametros.rutaLogica), 'contenido');
  }
  it('persiste intención con lease y tres intentos antes de ejecutar, y conserva recuperación si falla', async () => {
    const { service, create, updateMany } = escenario();
    const fallo = jest.fn(async () => { expect(create).toHaveBeenCalledTimes(1); throw new Error('fallo inyectado'); });
    await expect(service.conRecuperacion({ tipo: 'EVIDENCIA', autorId: 'actor', nombreOriginal: 'foto.png', contenido: Buffer.from('png') }, fallo))
      .rejects.toThrow('fallo inyectado');
    expect(create).toHaveBeenCalledWith({ data: expect.objectContaining({ tipo: 'ARCHIVO_ASOCIACION_RECUPERAR',
      estado: 'PROCESANDO', maxIntentos: 3, parametros: expect.objectContaining({ autorId: 'actor' }) }) });
    expect(updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: { estado: 'PENDIENTE', leaseToken: null, leaseHasta: null } }));
  });
  it('elimina el reservado sin asociación y permite repetir aun sin binario ni metadatos', async () => {
    await binario();
    const { service } = escenario();
    await expect(service.recuperarAsociacion(parametros)).resolves.toBe('ELIMINADO');
    await expect(readFile(join(root, parametros.rutaLogica))).rejects.toBeDefined();
    await expect(service.recuperarAsociacion(parametros)).resolves.toBe('AUSENTE_O_BINARIO_RECUPERADO');
  });
  it('conserva binario y metadatos cuando una asociación sí quedó confirmada', async () => {
    await binario();
    const { service } = escenario(true);
    await expect(service.recuperarAsociacion(parametros)).resolves.toBe('ASOCIADO_CONSERVADO');
    expect((await readFile(join(root, parametros.rutaLogica))).toString()).toBe('contenido');
  });
  it('rechaza una ruta o autor incongruente antes de borrar', async () => {
    const { service, tx } = escenario();
    await expect(service.recuperarAsociacion({ ...parametros, rutaLogica: '../ajeno.png' })).rejects.toThrow();
    await expect(service.recuperarAsociacion({ ...parametros, autorId: 'ajeno' })).rejects.toThrow();
    expect(tx.archivoAlmacenado.delete).not.toHaveBeenCalled();
  });
  it('cancela la recuperación si la escritura exclusiva detecta un recurso preexistente', async () => {
    const { service, updateMany } = escenario();
    await expect(service.conRecuperacion({ tipo: 'EVIDENCIA', autorId: 'actor', nombreOriginal: 'foto.png', contenido: Buffer.from('png') },
      async () => { throw new ConflictException({ code: 'ARCHIVO_RESERVADO_PREEXISTENTE' }); })).rejects.toThrow();
    expect(updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({
      estado: 'CANCELADO', errorCodigo: 'ARCHIVO_RESERVADO_PREEXISTENTE',
    }) }));
  });
});
