import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import {
  EstadoAdministrativo,
  EstadoObsolescencia,
  EstadoOperativo,
  EstadoResponsabilidad,
  EstadoUbicacion,
} from '@prisma/client';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/configure-app';
import { PrismaService } from '../../src/prisma/prisma.service';

const ubicacion = { id: '11111111-1111-4111-8111-111111111111', nombre: 'Aula 101' };

function prismaSimulado(): Pick<PrismaService, '$transaction' | 'onModuleDestroy'> {
  const transaccion = {
    $queryRaw: jest.fn().mockResolvedValueOnce([{ id: '22222222-2222-4222-8222-222222222222' }])
      .mockResolvedValueOnce([{ fecha: new Date('2026-10-02T10:00:00.000Z') }]),
    archivoAlmacenado: { findFirst: jest.fn().mockResolvedValue({ id: '11111111-1111-4111-8111-111111111111', nombreOriginal: 'imagen.jpg', mime: 'image/jpeg' }) },
    auditoriaEvento: { create: jest.fn().mockResolvedValue({ id: 'auditoria-1' }) },
    ubicacion: { findFirst: jest.fn().mockResolvedValue(ubicacion) },
    elemento: {
      create: jest.fn().mockResolvedValue({
        id: '22222222-2222-4222-8222-222222222222',
        nombre: 'Video beam',
        placa: 'AB-123',
        ubicacionActualId: ubicacion.id,
        estadoAdministrativo: EstadoAdministrativo.VIGENTE,
        estadoOperativo: EstadoOperativo.NO_VERIFICADO,
        estadoObsolescencia: EstadoObsolescencia.NO_DETERMINADA,
        estadoUbicacion: EstadoUbicacion.EN_UBICACION,
        estadoResponsabilidad: EstadoResponsabilidad.PENDIENTE,
        ubicacionActual: ubicacion,
      }),
      findUnique: jest.fn().mockResolvedValue({
        id: '22222222-2222-4222-8222-222222222222',
        estadoAdministrativo: EstadoAdministrativo.VIGENTE,
        estadoOperativo: EstadoOperativo.NO_VERIFICADO,
        estadoObsolescencia: EstadoObsolescencia.NO_DETERMINADA,
        estadoUbicacion: EstadoUbicacion.EN_UBICACION,
        estadoResponsabilidad: EstadoResponsabilidad.PENDIENTE,
      }),
      update: jest.fn().mockResolvedValue({
        id: '22222222-2222-4222-8222-222222222222',
        nombre: 'Video beam actualizado',
        placa: 'AB-123',
        ubicacionActualId: ubicacion.id,
        estadoAdministrativo: EstadoAdministrativo.VIGENTE,
        estadoOperativo: EstadoOperativo.NO_VERIFICADO,
        estadoObsolescencia: EstadoObsolescencia.NO_DETERMINADA,
        estadoUbicacion: EstadoUbicacion.EN_UBICACION,
        estadoResponsabilidad: EstadoResponsabilidad.PENDIENTE,
        ubicacionActual: ubicacion,
      }),
    },
    observacion: {
      create: jest.fn().mockResolvedValue({
        id: 'observacion-1',
        texto: 'Pendiente de revisión',
        procesoOrigenId: null,
        actorId: 'usuario-1',
        creadoEn: new Date('2026-10-02T10:00:00.000Z'),
      }),
    },
    evidencia: {
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue({
        id: 'evidencia-1',
        referenciaAlmacenamiento: '11111111-1111-4111-8111-111111111111',
        nombre: 'imagen.jpg',
        mime: 'image/jpeg',
        procesoOrigenId: null,
        actorId: 'usuario-1',
        creadoEn: new Date('2026-10-02T10:00:00.000Z'),
      }),
    },
    verificacion: {
      create: jest.fn().mockResolvedValue({
        id: 'verificacion-1',
        elementoId: '22222222-2222-4222-8222-222222222222',
        ubicacionObservadaId: ubicacion.id,
        estadoOperativo: EstadoOperativo.FUNCIONANDO,
        estadoObsolescencia: EstadoObsolescencia.NO_OBSOLETO,
        verificadaEn: new Date('2026-10-02T10:00:00.000Z'),
      }),
    },
  };

  const elementoListado = {
    id: '22222222-2222-4222-8222-222222222222',
    nombre: 'Video beam',
    placa: 'AB-123',
    ubicacionActualId: ubicacion.id,
    estadoAdministrativo: EstadoAdministrativo.VIGENTE,
    estadoUbicacion: EstadoUbicacion.EN_UBICACION,
  };

  return {
    $transaction: async (operacion: unknown) => {
      if (Array.isArray(operacion)) {
        return Promise.all(operacion);
      }

      const raiz = prismaSimulado() as unknown as { elemento: { findUnique(argumento: unknown): Promise<unknown> }; ubicacion: PrismaService['ubicacion'] };
      const tx = { ...transaccion, ubicacion: raiz.ubicacion, elemento: { ...transaccion.elemento,
        findUnique: async (argumento: { select?: { registrosHistorial?: unknown } }) =>
          argumento.select?.registrosHistorial ? raiz.elemento.findUnique(argumento) : transaccion.elemento.findUnique(),
      } };
      return (operacion as (tx: unknown) => Promise<unknown>)(tx);
    },
    elemento: {
      findMany: async () => [elementoListado],
      count: async () => 1,
      findUnique: async (
        argumento: Readonly<{ where: Readonly<{ id: string }>; select?: unknown }>,
      ) => {
        if (argumento.select !== undefined) {
          return {
            id: argumento.where.id,
            registrosHistorial: [
              { tipo: 'ESTADO', eventoId: 'estado-1', secuencia: 1, fechaRegistro: new Date('2026-10-01T10:00:00.000Z') },
              { tipo: 'EVIDENCIA', eventoId: 'evidencia-1', secuencia: 2, fechaRegistro: new Date('2026-10-02T10:00:00.000Z') },
            ],
            estadosHistoricos: [
              {
                id: 'estado-1',
                registradoEn: new Date('2026-10-01T10:00:00.000Z'),
                fuente: 'ALTA_MANUAL',
                fuenteId: 'ALTA_MANUAL',
                actorId: 'usuario-1',
                estadoAdministrativo: EstadoAdministrativo.VIGENTE,
                estadoOperativo: EstadoOperativo.NO_VERIFICADO,
                estadoObsolescencia: EstadoObsolescencia.NO_DETERMINADA,
                estadoUbicacion: EstadoUbicacion.EN_UBICACION,
                estadoResponsabilidad: EstadoResponsabilidad.PENDIENTE,
              },
            ],
            asignacionesUbicacion: [],
            asignacionesResponsable: [],
            mantenimientos: [],
            observaciones: [],
            evidencias: [
              {
                id: 'evidencia-1',
                creadoEn: new Date('2026-10-02T10:00:00.000Z'),
                actorId: 'usuario-1',
                nombre: 'imagen.jpg',
                mime: 'image/jpeg',
                referenciaAlmacenamiento: '11111111-1111-4111-8111-111111111111',
                procesoOrigenId: null,
                verificacionId: null,
              },
            ],
            verificaciones: [],
          };
        }

        const { where } = argumento;
        if (where.id !== elementoListado.id) {
          return null;
        }

        return {
          ...elementoListado,
          estadoOperativo: EstadoOperativo.NO_VERIFICADO,
          estadoObsolescencia: EstadoObsolescencia.NO_DETERMINADA,
          estadoResponsabilidad: EstadoResponsabilidad.PENDIENTE,
          ubicacionActual: ubicacion,
          asignacionesResponsable: [],
        };
      },
    },
    ubicacion: {
      count: async () => 1,
      findMany: async () => [
        {
          id: ubicacion.id,
          nombre: ubicacion.nombre,
          tipo: 'AULA',
          vigenteDesde: new Date('2026-10-01T00:00:00.000Z'),
          vigenteHasta: null,
        },
      ],
      create: async () => ({
        id: '44444444-4444-4444-8444-444444444444',
        nombre: 'Laboratorio 1',
        tipo: 'LABORATORIO',
        vigenteDesde: new Date('2026-10-01T00:00:00.000Z'),
        vigenteHasta: null,
      }),
      findFirst: async () => ({ id: ubicacion.id }),
      update: async () => ({
        id: ubicacion.id,
        nombre: 'Aula 102',
        tipo: 'AULA',
        vigenteDesde: new Date('2026-10-01T00:00:00.000Z'),
        vigenteHasta: null,
      }),
    },
    onModuleDestroy: async () => undefined,
  } as unknown as Pick<PrismaService, '$transaction' | 'onModuleDestroy'>;
}

describe('POST /elementos', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaSimulado())
      .compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('crea un elemento y devuelve 201', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/elementos')
      .send({
        nombre: 'Video beam',
        ubicacionId: ubicacion.id,
        placa: 'AB-123',
        actorId: 'usuario-1',
      })
      .expect(201)
      .expect(({ body }: { body: Record<string, unknown> }) => {
        expect(body.nombre).toBe('Video beam');
        expect(body.ubicacionActualId).toBe(ubicacion.id);
      });
  });

  it('acepta un alta manual sin placa', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/elementos')
      .send({
        nombre: 'Mesa de laboratorio',
        ubicacionId: ubicacion.id,
        actorId: 'usuario-1',
      })
      .expect(201);
  });

  it('rechaza un alta manual sin ubicación', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/elementos')
      .send({ nombre: 'Video beam', actorId: 'usuario-1' })
      .expect(400)
      .expect(({ body }: { body: { details?: { campo?: string }; code?: string } }) => {
        expect(body.code).toBe('CAMPO_REQUERIDO');
        expect(body.details?.campo).toBe('ubicacionId');
      });
  });

  it('rechaza un estado de ubicación enviado en un alta manual', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/elementos')
      .send({
        nombre: 'Video beam',
        ubicacionId: ubicacion.id,
        estadoUbicacion: 'PENDIENTE_DE_UBICACION',
        actorId: 'usuario-1',
      })
      .expect(400)
      .expect(({ body }: { body: { code?: string } }) => {
        expect(body.code).toBe('ESTADO_UBICACION_NO_PERMITIDO_EN_ALTA_MANUAL');
      });
  });

  it('consulta el inventario con filtros combinables', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/elementos')
      .query({ buscar: 'beam', ubicacionId: ubicacion.id, pagina: '1', tamano: '25' })
      .expect(200)
      .expect(({ body }: { body: { total?: number; items?: Array<{ nombre: string }> } }) => {
        expect(body.total).toBe(1);
        expect(body.items).toEqual([expect.objectContaining({ nombre: 'Video beam' })]);
      });
  });

  it('devuelve el detalle de un elemento existente', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/elementos/22222222-2222-4222-8222-222222222222')
      .expect(200)
      .expect(({ body }: { body: { id?: string; estados?: { operativo?: string } } }) => {
        expect(body.id).toBe('22222222-2222-4222-8222-222222222222');
        expect(body.estados?.operativo).toBe('NO_VERIFICADO');
      });
  });

  it('informa 404 para un elemento inexistente', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/elementos/33333333-3333-4333-8333-333333333333')
      .expect(404)
      .expect(({ body }: { body: { code?: string } }) => {
        expect(body.code).toBe('ELEMENTO_NO_ENCONTRADO');
      });
  });

  it('actualiza solo los campos editables de un elemento', async () => {
    await request(app.getHttpServer())
      .patch('/api/v1/elementos/22222222-2222-4222-8222-222222222222')
      .send({ nombre: 'Video beam actualizado', actorId: 'usuario-1' })
      .expect(200)
      .expect(({ body }: { body: { nombre?: string } }) => {
        expect(body.nombre).toBe('Video beam actualizado');
      });
  });

  it('rechaza cambios directos de ubicación', async () => {
    await request(app.getHttpServer())
      .patch('/api/v1/elementos/22222222-2222-4222-8222-222222222222')
      .send({ ubicacionId: ubicacion.id, actorId: 'usuario-1' })
      .expect(400)
      .expect(({ body }: { body: { code?: string } }) => {
        expect(body.code).toBe('SIN_CAMBIOS_EDITABLES');
      });
  });

  it('expone el historial cronológico de un elemento', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/elementos/22222222-2222-4222-8222-222222222222/historial')
      .expect(200)
      .expect(({ body }: { body: Array<{ tipo: string; fuente: string }> }) => {
        expect(body).toEqual([
          expect.objectContaining({ tipo: 'EVIDENCIA', nombre: 'imagen.jpg' }),
          expect.objectContaining({
            tipo: 'ESTADO',
            fuente: 'ALTA_MANUAL',
            estados: expect.objectContaining({ operativo: 'NO_VERIFICADO' }),
          }),
        ]);
      });
  });

  it('registra una observación inmutable para un elemento', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/elementos/22222222-2222-4222-8222-222222222222/observaciones')
      .send({ texto: 'Pendiente de revisión', actorId: 'usuario-1' })
      .expect(201)
      .expect(({ body }: { body: { texto?: string; actorId?: string } }) => {
        expect(body.texto).toBe('Pendiente de revisión');
        expect(body.actorId).toBe('usuario-1');
      });
  });

  it('registra una evidencia por referencia de almacenamiento', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/elementos/22222222-2222-4222-8222-222222222222/evidencias')
      .send({
        referenciaAlmacenamiento: '11111111-1111-4111-8111-111111111111',
        nombre: 'imagen.jpg',
        mime: 'image/jpeg',
        actorId: 'usuario-1',
      })
      .expect(201)
      .expect(({ body }: { body: { referenciaAlmacenamiento?: string } }) => {
        expect(body.referenciaAlmacenamiento).toBe('11111111-1111-4111-8111-111111111111');
      });
  });

  it('registra una verificación física', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/elementos/22222222-2222-4222-8222-222222222222/verificaciones')
      .send({
        ubicacionObservadaId: ubicacion.id,
        estadoAdministrativo: 'VIGENTE',
        estadoOperativo: 'FUNCIONANDO',
        estadoObsolescencia: 'NO_OBSOLETO',
        estadoUbicacion: 'EN_UBICACION',
        estadoResponsabilidad: 'PENDIENTE',
        evidenciaIds: [],
        actorId: 'usuario-1',
      })
      .expect(201)
      .expect(({ body }: { body: { estadoOperativo?: string } }) => {
        expect(body.estadoOperativo).toBe('FUNCIONANDO');
      });
  });

  it('consulta y administra ubicaciones vigentes', async () => {
    await request(app.getHttpServer()).get('/api/v1/ubicaciones').expect(200).expect(({ body }) => {
      expect(body.items).toEqual([expect.objectContaining({ nombre: 'Aula 101', tipo: 'AULA' })]);
      expect(body).toMatchObject({ total: 1, pagina: 1, tamano: 25 });
    });

    await request(app.getHttpServer())
      .post('/api/v1/ubicaciones')
      .send({ nombre: 'Laboratorio 1', tipo: 'LABORATORIO' })
      .expect(201)
      .expect(({ body }) => expect(body.nombre).toBe('Laboratorio 1'));

    await request(app.getHttpServer())
      .patch('/api/v1/ubicaciones/11111111-1111-4111-8111-111111111111')
      .send({ nombre: 'Aula 102' })
      .expect(200)
      .expect(({ body }) => expect(body.nombre).toBe('Aula 102'));
  });
});
