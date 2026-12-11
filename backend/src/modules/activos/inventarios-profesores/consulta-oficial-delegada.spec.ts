import { ConsultaOficialDelegadaService } from './consulta-oficial-delegada.service';
import type { PrismaService } from '../../../prisma/prisma.service';
import type { StorageService } from '../../../platform/storage/storage.service';
import { PoliticaArchivoCosmosService } from '../../../platform/storage/politica-archivo-cosmos.service';
import type { ArchivoMeta } from '../../../platform/storage/storage.contract';
import { ambitoFilaOficial } from '../../../platform/auth/ambito-fila-oficial';
const usuario = { id: 'encargado', administrador: false, permisos: new Set(['INVENTARIO_CONSULTAR']), aulas: new Set(['aula-1']), bodegas: new Set<string>() };
describe('Lectura oficial delegada (persistencia simulada)', () => {
  function escenario(total = 1n, ocultas = 0n) {
    const tx = { inventarioProfesor: { findUnique: jest.fn().mockResolvedValue({ id: 'i', version: 1, archivoOriginal: { id: 'f', tipo: 'IMPORTACION' } }), count: jest.fn().mockResolvedValue(1) },
      $queryRaw: jest.fn().mockResolvedValueOnce([{ total, ocultas, cobertura: true }]).mockResolvedValueOnce([{ id: 'fila-autorizada', numeroFila: 1 }]) };
    const db = { ...tx, $transaction: jest.fn(async fn => fn(tx)) }; const leer = jest.fn().mockResolvedValue({ contenido: Buffer.from('original') });
    return { service: new ConsultaOficialDelegadaService(db as unknown as PrismaService, { leer } as unknown as StorageService), tx, db, leer };
  }
  it('cuenta y pagina solo filas autorizadas en misma instantánea', async () => {
    const e = escenario(); const r = await e.service.consultar('i', 2, 25, usuario);
    expect(r).toMatchObject({ total: 1, pagina: 2, originalDisponible: true });
    const sql = e.tx.$queryRaw.mock.calls[0][0]; expect(sql.join(' ')).toContain('COUNT(*)');
    const consulta = e.tx.$queryRaw.mock.calls[1]; expect(consulta[0].join(' ')).toContain('ORDER BY'); expect(consulta).toContain(25);
  });
  it('mixto muestra autorizadas y deniega original', async () => {
    const e = escenario(1n, 2n); await expect(e.service.original('i', usuario)).rejects.toThrow(); expect(e.leer).not.toHaveBeenCalled();
  });
  it('sin filas visibles oculta inventario', async () => { await expect(escenario(0n, 3n).service.consultar('i', 1, 25, usuario)).rejects.toThrow(); });
  it('sin permiso no consulta DB', async () => { const e = escenario(); await expect(e.service.consultar('i', 1, 25, { ...usuario, permisos: new Set() })).rejects.toThrow(); expect(e.db.$transaction).not.toHaveBeenCalled(); });
  it('original completo vuelve a pasar por política Storage', async () => { const e = escenario(); await e.service.original('i', usuario); expect(e.leer).toHaveBeenCalledWith('f', usuario.id, usuario); });
  it('no confunde placa reutilizada o null con correspondencia fiable', () => {
    const sql = ambitoFilaOficial(usuario); expect(sql.sql).toContain('COUNT(*)'); expect(sql.sql).toContain('= 1'); expect(sql.sql).toContain('IS NOT NULL'); expect(sql.values).toContain('aula-1');
  });
  it('sin aulas no autoriza, global incluye indeterminadas', () => {
    expect(ambitoFilaOficial({ ...usuario, aulas: new Set() }).sql).toBe('FALSE'); expect(ambitoFilaOficial({ ...usuario, administrador: true }).sql).toBe('TRUE');
  });
  it('Storage genérico rechaza archivo mixto aunque sea su autor', async () => {
    const e = escenario(); e.tx.$queryRaw.mockReset().mockResolvedValue([{ total: 3n, ocultas: 1n, cobertura: true }]);
    const policy = new PoliticaArchivoCosmosService(e.db as unknown as PrismaService);
    expect(await policy.puedeLeer(usuario.id, { id: 'f', tipo: 'IMPORTACION', autorId: usuario.id } as ArchivoMeta, usuario)).toBe(false);
  });
  it('Storage revalida cambio de ámbito antes de leer original ajeno', async () => {
    const e = escenario(); e.tx.$queryRaw.mockReset().mockResolvedValueOnce([{ total: 1n, ocultas: 0n, cobertura: true }]).mockResolvedValueOnce([{ total: 1n, ocultas: 1n, cobertura: true }]);
    const policy = new PoliticaArchivoCosmosService(e.db as unknown as PrismaService); const archivo = { id: 'f', tipo: 'IMPORTACION', autorId: 'otro' } as ArchivoMeta;
    expect(await policy.puedeLeer(usuario.id, archivo, usuario)).toBe(true); expect(await policy.puedeLeer(usuario.id, archivo, usuario)).toBe(false);
  });
  it('sin cobertura de todo el original no permite descarga aunque las filas publicadas sean visibles', async () => {
    const e = escenario(); e.tx.$queryRaw.mockReset().mockResolvedValueOnce([{ total: 1n, ocultas: 0n, cobertura: false }]).mockResolvedValueOnce([{ id: 'fila' }]);
    await expect(e.service.original('i', usuario)).rejects.toThrow(); expect(e.leer).not.toHaveBeenCalled();
  });});
