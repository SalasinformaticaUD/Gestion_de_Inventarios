import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../src/prisma/prisma.service';
import { AuditService } from '../../src/platform/audit/audit.service';
import type { StorageService } from '../../src/platform/storage/storage.service';
import { PoliticaArchivoCosmosService } from '../../src/platform/storage/politica-archivo-cosmos.service';
import { GruposSimilaresService } from '../../src/modules/activos/grupos-similares/grupos-similares.service';
import { ArchivosFotografiasService } from '../../src/modules/activos/grupos-similares/archivos-fotografias.service';
import { ElementosService } from '../../src/modules/activos/elementos/elementos.service';
const postgres = process.env.TEST_DATABASE_URL ? describe : describe.skip;
postgres('Catálogo de grupos y fotografías con PostgreSQL', () => {
  let db: PrismaService; let grupos: GruposSimilaresService; let fotos: ArchivosFotografiasService;
  let a: string; let b: string; let ids: string[]; let miembro: string;
  let fotosIds: string[]; let archivos: Awaited<ReturnType<PrismaService['archivoAlmacenado']['create']>>[];
  const nombre = `CAT-${randomUUID()}`;
  const usuario = () => ({ id: 'autor', administrador: false, aulas: new Set([a]), bodegas: new Set<string>(), permisos: new Set(['INVENTARIO_CONSULTAR']) });
  beforeAll(async () => {
    const schema = new URL(process.env.TEST_DATABASE_URL!).searchParams.get('schema');
    if (!schema?.startsWith('test_activos_')) throw new Error('Use npm run verify:grupos-db-e2e con base exclusiva confirmada.');
    db = new PrismaService({ datasourceUrl: process.env.TEST_DATABASE_URL }); await db.$connect();
    const audit = new AuditService(db); grupos = new GruposSimilaresService(db, audit);
    fotos = new ArchivosFotografiasService(db, {} as StorageService, grupos);
    a = (await db.ubicacion.create({ data: { nombre: 'A', tipo: 'AULA' } })).id;
    b = (await db.ubicacion.create({ data: { nombre: 'B', tipo: 'AULA' } })).id;
    ids = [];
    for (let i = 0; i < 5; i++) ids.push((await db.grupoElementosSimilares.create({ data: { nombre } })).id);
    const elementos = new ElementosService(db, audit);
    for (const [i, ubicacionId] of [[0, a], [1, a], [2, a], [2, b], [4, a]] as const) {
      const e = await elementos.crear({ nombre: 'Integrante', ubicacionId, actorId: 'prueba' });
      await db.elemento.update({ where: { id: e.id }, data: { grupoElementosSimilaresId: ids[i], ...(i === 4 ? { ubicacionActualId: null } : {}) } });
      if (i === 0) miembro = e.id;
    }
    fotosIds = []; archivos = [];
    for (let i = 0; i < 4; i++) {
      const archivo = await db.archivoAlmacenado.create({ data: { tipo: 'FOTOGRAFIA', nombreOriginal: `foto-${i}.png`, mime: 'image/png', extension: '.png', tamanoBytes: 1, sha256: 'a'.repeat(64), autorId: i === 1 ? 'ajeno' : 'autor', rutaLogica: randomUUID() } });
      archivos.push(archivo);
      const f = await db.fotografia.create({ data: { grupoElementosSimilaresId: ids[0], archivoAlmacenadoId: archivo.id, referenciaAlmacenamiento: archivo.id, nombre: archivo.nombreOriginal, mime: archivo.mime, actorId: archivo.autorId } });
      fotosIds.push(f.id);
      if (i >= 2) await db.fotografia.create({ data: { grupoElementosSimilaresId: ids[i], archivoAlmacenadoId: archivo.id, referenciaAlmacenamiento: archivo.id, nombre: archivo.nombreOriginal, mime: archivo.mime, actorId: archivo.autorId } });
    }
  });
  afterAll(async () => db?.$disconnect());
  it('aplica visibilidad antes de total/páginas y desempata nombres iguales por UUID', async () => {
    const p1 = await grupos.listar(nombre.toLowerCase(), 1, 1, usuario());
    const p2 = await grupos.listar(nombre, 2, 1, usuario());
    expect(p1.total).toBe(2); expect(p2.total).toBe(2);
    expect([p1.items[0].id, p2.items[0].id]).toEqual(ids.slice(0, 2).sort());
    expect(p1.items[0].elementosTotal).toBe(1);
    expect((await grupos.listar('sin coincidencia', 1, 25, usuario())).total).toBe(0);
  });
  it('vacíos/multiámbito/nulos quedan accesibles solo cuando corresponde al alcance completo', async () => {
    expect((await grupos.listar(nombre, 1, 25, { ...usuario(), aulas: new Set(['*']) })).total).toBe(5);
    expect((await grupos.listar(nombre, 1, 25, { ...usuario(), administrador: true })).total).toBe(5);
    expect((await grupos.listar(nombre, 1, 25, { ...usuario(), aulas: new Set([a, b]) })).total).toBe(3);
  });
  it('lista y cuenta solo fotos propias cuyo archivo no está enlazado a grupos ajenos/vacíos', async () => {
    const r = await fotos.listar(ids[0], 1, 25, usuario());
    expect(r.total).toBe(1); expect(r.items.map((f) => f.id)).toEqual([fotosIds[0]]);
    expect((await fotos.listar(ids[0], 1, 25, { ...usuario(), aulas: new Set(['*']) })).total).toBe(2);
    expect((await fotos.listar(ids[0], 1, 25, { ...usuario(), administrador: true })).total).toBe(4);
    const policy = new PoliticaArchivoCosmosService(db);
    expect(await policy.puedeLeer('autor', archivos[0], usuario())).toBe(true);
    for (const archivo of archivos.slice(1)) expect(await policy.puedeLeer('autor', archivo, usuario())).toBe(false);
  });
  it('metadatos repiten los filtros particulares de autoría y ámbito compartido', async () => {
    await expect(fotos.metadatos(ids[0], fotosIds[0], usuario())).resolves.toMatchObject({ nombreOriginal: 'foto-0.png' });
    for (const foto of fotosIds.slice(1)) await expect(fotos.metadatos(ids[0], foto, usuario())).rejects.toMatchObject({ status: 404 });
  });
  it('grupo vacío consultable globalmente no concede fotos a no administradores', async () => {
    await expect(fotos.listar(ids[3], 1, 25, usuario())).rejects.toMatchObject({ status: 403 });
    expect((await fotos.listar(ids[3], 1, 25, { ...usuario(), aulas: new Set(['*']) })).total).toBe(0);
    expect((await fotos.listar(ids[3], 1, 25, { ...usuario(), administrador: true })).total).toBe(1);
    await expect(fotos.listar(ids[2], 1, 25, usuario())).rejects.toMatchObject({ status: 403 });
  });
  it('un cambio de ubicación posterior invalida nuevas consultas del grupo y foto', async () => {
    await db.elemento.update({ where: { id: miembro }, data: { ubicacionActualId: b } });
    expect((await grupos.listar(nombre, 1, 25, usuario())).total).toBe(1);
    await expect(fotos.metadatos(ids[0], fotosIds[0], usuario())).rejects.toMatchObject({ status: 403 });
  });
});
