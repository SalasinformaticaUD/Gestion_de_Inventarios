import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ConfigService } from '@nestjs/config';
import { TipoArchivo } from '@prisma/client';
import { PrismaService } from '../../src/prisma/prisma.service';
import { AuditService } from '../../src/platform/audit/audit.service';
import { StorageService } from '../../src/platform/storage/storage.service';
import { PoliticaArchivoCosmosService } from '../../src/platform/storage/politica-archivo-cosmos.service';
import { RevisionTraspasosService } from '../../src/modules/activos/migracion/revision-traspasos.service';

const postgres = process.env.TEST_DATABASE_URL ? describe : describe.skip;
postgres('Soportes históricos con PostgreSQL y Storage reales', () => {
  let db: PrismaService;
  let raiz: string;
  let storage: StorageService;
  const usuario = { id: 'admin-soporte-historico', administrador: true, permisos: new Set<string>(), aulas: new Set<string>(), bodegas: new Set<string>() };

  beforeAll(async () => {
    if (process.env.TEST_DATABASE_CONFIRMED !== 'true' || !new URL(process.env.TEST_DATABASE_URL!).searchParams.get('schema')?.startsWith('test_activos_')) {
      throw new Error('Use npm run verify:solicitudes-soporte-db');
    }
    db = new PrismaService({ datasourceUrl: process.env.TEST_DATABASE_URL });
    await db.$connect();
    raiz = await mkdtemp(join(tmpdir(), 'inventarios-soporte-historico-'));
    storage = new StorageService(db, new ConfigService({ STORAGE_ROOT: raiz }), new PoliticaArchivoCosmosService(db));
  });

  afterAll(async () => {
    await db?.$disconnect();
    if (raiz) await rm(raiz, { recursive: true, force: true });
  });

  async function escenario() {
    const archivo = (tipo: TipoArchivo) => storage.guardar({
      tipo, nombreOriginal: 'prueba.pdf', autorId: usuario.id,
      contenido: Buffer.from('%PDF-1.4\n% ' + randomUUID() + '\n%%EOF'),
    });
    const original = await archivo(TipoArchivo.IMPORTACION);
    const soporte = await archivo(TipoArchivo.TRASPASO);
    const solicitud = await db.importacion.create({ data: {
      archivoId: original.id, autorId: usuario.id, estado: 'PREPROCESADA',
      fuente: 'SOLICITUD_TRASPASO_HISTORICA', opciones: { fechaSolicitudOriginal: '12/07/2026' },
    } });
    const datos = { soporteId: soporte.id, fechaEfectiva: '2026-07-20T14:00:00Z', confirmarRevisionDocumental: true, justificacion: 'Confirmación documental de prueba' };
    const audit = new AuditService(db);
    return { solicitud, soporte, datos, audit, servicio: new RevisionTraspasosService(db, audit, storage) };
  }

  it('serializa dos confirmaciones iguales, conserva el soporte y audita una vez', async () => {
    const { solicitud, soporte, servicio, datos } = await escenario();
    const resultados = await Promise.all([servicio.revisarSoporte(solicitud.id, datos, usuario), servicio.revisarSoporte(solicitud.id, datos, usuario)]);
    expect(resultados[0]).toEqual(resultados[1]);
    expect(await db.auditoriaEvento.count({ where: { entidadId: solicitud.id, accion: 'CONFIRM' } })).toBe(1);
    await expect(storage.descartarNoAsociado(soporte.id, usuario.id)).rejects.toMatchObject({ code: 'P2003' });
    expect((await storage.leer(soporte.id, usuario.id, usuario)).archivo.sha256).toBe(soporte.sha256);
  });

  it('revierte la vinculación si falla la auditoría', async () => {
    const { solicitud, servicio, datos, audit } = await escenario();
    jest.spyOn(audit, 'registrar').mockRejectedValueOnce(new Error('fallo de auditoría simulado'));
    await expect(servicio.revisarSoporte(solicitud.id, datos, usuario)).rejects.toThrow('fallo de auditoría');
    expect(await db.revisionSoporteSolicitudHistorica.findUnique({ where: { importacionId: solicitud.id } })).toBeNull();
  });
});
