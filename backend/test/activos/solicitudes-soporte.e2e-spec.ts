import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { TipoArchivo } from '@prisma/client';
import request from 'supertest';
import { configureApp } from '../../src/configure-app';
import { AuthModule } from '../../src/platform/auth/auth.module';
import { CosmosJwtService } from '../../src/platform/auth/cosmos-jwt.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { AuditService } from '../../src/platform/audit/audit.service';
import { StorageService } from '../../src/platform/storage/storage.service';
import { RevisionBajasService } from '../../src/modules/activos/migracion/revision-bajas.service';
import { RevisionTraspasosService } from '../../src/modules/activos/migracion/revision-traspasos.service';
import { SolicitudesBajaController } from '../../src/modules/activos/migracion/solicitudes-baja.controller';
import { SolicitudesTraspasoController } from '../../src/modules/activos/migracion/solicitudes-traspaso.controller';
import { SolicitudesBajaService } from '../../src/modules/activos/migracion/solicitudes-baja.service';
import { SolicitudesTraspasoService } from '../../src/modules/activos/migracion/solicitudes-traspaso.service';

const traspaso = '11111111-1111-4111-8111-111111111111';
const baja = '22222222-2222-4222-8222-222222222222';
const original = '33333333-3333-4333-8333-333333333333';
const soporteTraspaso = '44444444-4444-4444-8444-444444444444';
const soporteBaja = '55555555-5555-4555-8555-555555555555';
const concepto = '66666666-6666-4666-8666-666666666666';
const datos = {
  soporteId: soporteTraspaso, fechaEfectiva: '2026-07-20T09:00:00-05:00',
  confirmarRevisionDocumental: true, justificacion: 'Fecha y firmas cotejadas por el operador',
};

describe('Revisión documental histórica por HTTP con Storage, JWT y persistencia sustituidos', () => {
  let app: INestApplication;
  type Revision = { importacionId: string; soporteId: string; conceptoTecnicoId: string | null; fechaEfectiva: Date; confirmadoPor: string; justificacion: string; confirmadoEn: Date };
  const revisiones = new Map<string, Revision>();
  const archivo = (id: string, tipo: TipoArchivo, sha: string) => ({
    id, tipo, autorId: 'admin', nombreOriginal: 'soporte.pdf', sha256: sha.repeat(64), mime: 'application/pdf',
  });
  const archivos = new Map([
    [original, archivo(original, TipoArchivo.IMPORTACION, '1')],
    [soporteTraspaso, archivo(soporteTraspaso, TipoArchivo.TRASPASO, '2')],
    [soporteBaja, archivo(soporteBaja, TipoArchivo.BAJA, '3')],
    [concepto, archivo(concepto, TipoArchivo.EVIDENCIA, '4')],
  ]);
  function presentar(revision?: Revision) {
    return revision ? { ...revision, soporte: archivos.get(revision.soporteId), conceptoTecnico: archivos.get(revision.conceptoTecnicoId ?? '') ?? null } : null;
  }
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([{ id: original }]),
    importacion: {
      findFirst: async ({ where }: { where: { id: string; autorId: string; fuente: string } }) => {
        const fuente = where.id === traspaso ? 'SOLICITUD_TRASPASO_HISTORICA' : 'SOLICITUD_BAJA_HISTORICA';
        if (where.autorId !== 'admin' || where.fuente !== fuente || ![traspaso, baja].includes(where.id)) return null;
        return { id: where.id, estado: 'PREPROCESADA', archivoId: original, opciones: { fechaSolicitudOriginal: '12/07/2026' }, revisionSoporte: presentar(revisiones.get(where.id)) };
      },
    },
    archivoAlmacenado: { findUnique: async () => archivos.get(original) },
    revisionSoporteSolicitudHistorica: {
      findUnique: async ({ where }: { where: { importacionId: string } }) => presentar(revisiones.get(where.importacionId)),
      upsert: jest.fn(async ({ create }: { create: Revision }) => {
        revisiones.set(create.importacionId, create);
        return presentar(create);
      }),
    },
    registroImportacion: { findMany: async () => [] },
    elemento: { findMany: async () => [] },
  };
  const leer = jest.fn(async (id: string) => ({ archivo: archivos.get(id), contenido: Buffer.from('soporte ficticio') }));
  const registrar = jest.fn();

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }), AuthModule],
      controllers: [SolicitudesTraspasoController, SolicitudesBajaController],
      providers: [
        RevisionTraspasosService, RevisionBajasService,
        { provide: SolicitudesTraspasoService, useValue: {} },
        { provide: SolicitudesBajaService, useValue: {} },
        { provide: StorageService, useValue: { leer } },
        { provide: AuditService, useValue: { registrar } },
        { provide: PrismaService, useValue: { ...tx, $transaction: async (fn: (cliente: typeof tx) => unknown) => fn(tx) } },
      ],
    }).overrideProvider(CosmosJwtService).useValue({
      activo: () => true,
      verificar: async (token: string) => ({ id: token, administrador: token !== 'limitado', permisos: new Set(), aulas: new Set(), bodegas: new Set() }),
    }).compile();
    app = modulo.createNestApplication();
    configureApp(app);
    await app.init();
  });
  beforeEach(() => {
    revisiones.clear();
    jest.clearAllMocks();
  });
  afterAll(async () => app.close());

  const ruta = (tipo: 'traspasos' | 'bajas', id: string) => `/api/v1/solicitudes-historicas/${tipo}/${id}`;
  const patch = (body: object = datos, token = 'admin') =>
    request(app.getHttpServer()).patch(ruta('traspasos', traspaso) + '/soporte').auth(token, { type: 'bearer' }).send(body);
  const preparar = (tipo: 'traspasos' | 'bajas', id: string) =>
    request(app.getHttpServer()).get(ruta(tipo, id) + '/preparacion').auth('admin', { type: 'bearer' });

  it('guarda soporte, fecha, actor y justificación y conserva la fecha de solicitud', async () => {
    await patch().expect(200);
    const r = await preparar('traspasos', traspaso).expect(200);
    expect(r.body).toMatchObject({
      fechaSolicitudOriginal: '12/07/2026', operacionAplicada: false, aplicacionPermitida: false,
      revisionSoporte: { soporteId: soporteTraspaso, confirmadoPor: 'admin', fechaEfectiva: '2026-07-20T14:00:00.000Z', justificacion: datos.justificacion, soporte: { sha256: '2'.repeat(64) } },
    });
    expect(r.body.faltantes).toContain('BIENES_POR_RESOLVER');
    expect(r.body.faltantes).not.toContain('FECHA_EFECTIVA_CONFIRMADA');
    expect(r.body.faltantes).not.toContain('EVIDENCIA_FIRMADA_VERIFICADA');
    expect(registrar).toHaveBeenCalledWith(expect.objectContaining({ accion: 'CONFIRM', actorId: 'admin', entidadId: traspaso }), tx);
  });

  it('reintenta la misma revisión sin escribir ni auditar de nuevo', async () => {
    const primera = await patch().expect(200);
    const segunda = await patch({ ...datos, fechaEfectiva: '2026-07-20T14:00:00Z' }).expect(200);
    expect(segunda.body).toEqual(primera.body);
    expect(tx.revisionSoporteSolicitudHistorica.upsert).toHaveBeenCalledTimes(1);
    expect(registrar).toHaveBeenCalledTimes(1);
  });

  it('distingue en baja el soporte de entrega del concepto técnico', async () => {
    const url = ruta('bajas', baja);
    const guardar = (body: object) => request(app.getHttpServer()).patch(url + '/soporte').auth('admin', { type: 'bearer' }).send(body);
    await guardar({ ...datos, soporteId: soporteBaja }).expect(200);
    const parcial = await preparar('bajas', baja).expect(200);
    expect(parcial.body.faltantes).toContain('CONCEPTO_TECNICO_ADJUNTO');
    expect(parcial.body.faltantes).not.toContain('EVIDENCIA_ENTREGA_Y_VISTO_BUENO');
    await guardar({ ...datos, soporteId: soporteBaja, conceptoTecnicoId: concepto }).expect(200);
    const completa = await preparar('bajas', baja).expect(200);
    expect(completa.body.faltantes).not.toContain('CONCEPTO_TECNICO_ADJUNTO');
    expect(completa.body.revisionSoporte.conceptoTecnico.id).toBe(concepto);
    expect(completa.body.aplicacionPermitida).toBe(false);
    expect(registrar).toHaveBeenLastCalledWith(expect.objectContaining({ valoresAntes: expect.objectContaining({ conceptoTecnicoId: null }) }), tx);
  });

  it('deniega a un perfil limitado y oculta la solicitud ajena antes de leer archivos', async () => {
    await patch(datos, 'limitado').expect(403);
    await patch(datos, 'otro-admin').expect(404);
    expect(leer).not.toHaveBeenCalled();
  });

  it.each(['2026-02-30T10:00:00Z', '2026-07-20', '2099-07-20T10:00:00Z'])('rechaza fecha inválida, ambigua o futura: %s', async fechaEfectiva => {
    await patch({ ...datos, fechaEfectiva }).expect(400);
    expect(leer).not.toHaveBeenCalled();
  });

  it('requiere confirmación explícita y obtiene el actor de la sesión', async () => {
    await patch({ ...datos, confirmarRevisionDocumental: false }).expect(400);
    await patch({ ...datos, confirmadoPor: 'otra-persona' }).expect(400);
    expect(leer).not.toHaveBeenCalled();
  });

  it('rechaza tipo incorrecto y archivo de otro autor', async () => {
    await patch({ ...datos, soporteId: soporteBaja }).expect(400);
    leer.mockResolvedValueOnce({ archivo: { ...archivos.get(soporteTraspaso)!, autorId: 'otro' }, contenido: Buffer.alloc(0) });
    await patch().expect(400);
    expect(registrar).not.toHaveBeenCalled();
  });

  it('rechaza una copia byte a byte del documento original subida como soporte', async () => {
    leer.mockResolvedValueOnce({ archivo: { ...archivos.get(soporteTraspaso)!, sha256: '1'.repeat(64) }, contenido: Buffer.alloc(0) });
    const r = await patch().expect(409);
    expect(r.body.code).toBe('SOPORTES_DOCUMENTALES_NO_DISTINTOS');
    expect(registrar).not.toHaveBeenCalled();
  });

  it('rechaza un archivo que desapareció entre la lectura y el bloqueo', async () => {
    tx.$queryRaw.mockResolvedValueOnce([{ id: traspaso }]).mockResolvedValueOnce([]);
    const r = await patch().expect(409);
    expect(r.body.code).toBe('SOPORTE_CAMBIO_DESDE_LECTURA');
    expect(tx.revisionSoporteSolicitudHistorica.upsert).not.toHaveBeenCalled();
  });
});
