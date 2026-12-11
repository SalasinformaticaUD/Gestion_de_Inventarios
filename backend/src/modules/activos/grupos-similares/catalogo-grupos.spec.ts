import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';
import type { PrismaService } from '../../../prisma/prisma.service';
import type { AuditService } from '../../../platform/audit/audit.service';
import type { StorageService } from '../../../platform/storage/storage.service';
import { GruposSimilaresService } from './grupos-similares.service';
import { ArchivosFotografiasService } from './archivos-fotografias.service';
import { grupoVisible, fotografiaVisible } from './visibilidad-grupos';
import { consultaCatalogo } from './consulta-catalogo';
const usuario: UsuarioCosmos = { id: 'autor', administrador: false, aulas: new Set(['aula-1']), permisos: new Set(['INVENTARIO_CONSULTAR']), bodegas: new Set() };
describe('Catálogo autorizado de grupos y fotografías', () => {
  it('filtra todos los integrantes, excluye vacíos y ámbitos nulos para perfiles limitados', () => {
    expect(grupoVisible(usuario)).toEqual({ elementos: { some: {}, none: { OR: [{ ubicacionActualId: null }, { ubicacionActualId: { notIn: ['aula-1'] } }] } } });
  });
  it.each([{ ...usuario, administrador: true }, { ...usuario, aulas: new Set(['*']) }])('administrador o ámbito global pueden consultar grupos vacíos', (u) => expect(grupoVisible(u)).toEqual({}));
  it('página y total utilizan exactamente el mismo filtro y una instantánea coherente sin N+1', async () => {
    const findMany = jest.fn().mockResolvedValue([{ id: 'g1', nombre: 'Equipos', creadoEn: new Date(), _count: { elementos: 2 } }]);
    const count = jest.fn().mockResolvedValue(4);
    const tx = { grupoElementosSimilares: { findMany, count } };
    const transaction = jest.fn(async (fn: (db: typeof tx) => Promise<unknown>) => fn(tx));
    const s = new GruposSimilaresService({ $transaction: transaction } as unknown as PrismaService, {} as AuditService);
    expect(await s.listar('Equipo', 2, 2, usuario)).toMatchObject({ items: [{ id: 'g1', nombre: 'Equipos', elementosTotal: 2 }], total: 4, pagina: 2, tamano: 2 });
    expect(findMany).toHaveBeenCalledTimes(1); expect(count).toHaveBeenCalledTimes(1);
    expect(findMany.mock.calls[0][0]).toMatchObject({ skip: 2, take: 2, orderBy: [{ nombre: 'asc' }, { id: 'asc' }] });
    expect(count.mock.calls[0][0].where).toBe(findMany.mock.calls[0][0].where);
    expect(findMany.mock.calls[0][0].where).toEqual({ ...grupoVisible(usuario), nombre: { contains: 'Equipo', mode: 'insensitive' } });
    expect(transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: 'RepeatableRead' });
  });
  it('solo administrador omite autoría y ámbitos cruzados del archivo', () => {
    expect(fotografiaVisible({ ...usuario, administrador: true })).toEqual({ archivoAlmacenado: { is: { tipo: 'FOTOGRAFIA' } } });
    const filtro = fotografiaVisible(usuario).archivoAlmacenado;
    expect(filtro).toMatchObject({ is: { autorId: 'autor', fotografiasGrupo: { none: { grupoElementosSimilares: { is: { OR: expect.arrayContaining([{ elementos: { none: {} } }]) } } } } } });
    expect(fotografiaVisible({ ...usuario, aulas: new Set(['*']) })).toEqual({ archivoAlmacenado: { is: { tipo: 'FOTOGRAFIA', autorId: 'autor', fotografiasGrupo: { none: { grupoElementosSimilares: { is: { OR: [{ elementos: { none: {} } }] } } } } } } });
  });
  it('fotografías y total aplican autoría y todos los grupos del archivo antes de paginar', async () => {
    const tx = { grupoElementosSimilares: { findUnique: jest.fn().mockResolvedValue({ elementos: [{ ubicacionActualId: 'aula-1' }] }) },
      fotografia: { findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(0) } };
    const prisma = { $transaction: (fn: (db: typeof tx) => unknown) => fn(tx) } as unknown as PrismaService;
    const s = new ArchivosFotografiasService(prisma, {} as StorageService, {} as GruposSimilaresService);
    expect(await s.listar('g1', 2, 10, usuario)).toEqual({ items: [], total: 0, pagina: 2, tamano: 10 });
    expect(tx.fotografia.findMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 10, take: 10, where: { grupoElementosSimilaresId: 'g1', ...fotografiaVisible(usuario) }, orderBy: [{ creadaEn: 'desc' }, { id: 'asc' }] }));
    expect(tx.fotografia.count.mock.calls[0][0].where).toBe(tx.fotografia.findMany.mock.calls[0][0].where);
  });
  it.each([[], [{ ubicacionActualId: 'aula-1' }, { ubicacionActualId: 'ajena' }], [{ ubicacionActualId: null }]].map((elementos) => ({ elementos })))('no consulta fotografías si el grupo excede el ámbito: %j', async ({ elementos }) => {
    const tx = { grupoElementosSimilares: { findUnique: jest.fn().mockResolvedValue({ elementos }) }, fotografia: { findMany: jest.fn() } };
    const s = new ArchivosFotografiasService({ $transaction: (fn: (db: typeof tx) => unknown) => fn(tx) } as unknown as PrismaService, {} as StorageService, {} as GruposSimilaresService);
    await expect(s.listar('g1', 1, 25, usuario)).rejects.toMatchObject({ status: 403 });
    expect(tx.fotografia.findMany).not.toHaveBeenCalled();
  });
  it('normaliza nombre y conserva la paginación publicada', () => {
    expect(consultaCatalogo({ buscar: '  Equipo ', pagina: '2', tamano: '50' }, true)).toEqual({ buscar: 'Equipo', pagina: 2, tamano: 50 });
    expect(consultaCatalogo({})).toMatchObject({ pagina: 1, tamano: 25 });
  });
  it.each([{ pagina: '0' }, { tamano: '101' }, { pagina: '9007199254740991' }, { buscar: ['a', 'b'] }, { buscar: 'x'.repeat(201) }, { aulaId: 'ajena' }])('rechaza filtros inválidos %j', (q) => expect(() => consultaCatalogo(q, true)).toThrow());
});
