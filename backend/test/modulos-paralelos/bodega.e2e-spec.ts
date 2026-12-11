import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { configureApp } from '../../src/configure-app';
import { AuthModule } from '../../src/platform/auth/auth.module';
import { CosmosJwtService } from '../../src/platform/auth/cosmos-jwt.service';
import type { UsuarioCosmos } from '../../src/platform/auth/auth.contract';
import { PrismaService } from '../../src/prisma/prisma.service';
import { BodegaController } from '../../src/modules/modulos-paralelos/bodega.controller';
import { BodegaService } from '../../src/modules/modulos-paralelos/bodega.service';
import { EntregasController } from '../../src/modules/modulos-paralelos/entregas.controller';
import { EntregasService } from '../../src/modules/modulos-paralelos/entregas.service';
import { EventosModulosParalelosService } from '../../src/modules/modulos-paralelos/eventos-modulos-paralelos.service';

describe('Bodega y entregas — recorrido completo e2e y autorización Cosmos', () => {
  let app: INestApplication<App>;

  let insumoMemoria = {
    id: 'ins-1',
    categoriaId: 'cat-1',
    nombre: 'Marcador borrable',
    marca: 'Institucional',
    presentacion: 'Caja x 50',
    factorUnidades: 50,
    existenciasCerradas: 10,
    unidadesSueltas: 0,
    saldoNormalizado: 500,
    inventarioInicialNormalizado: 500,
    categoria: { id: 'cat-1', nombre: 'Papelería' },
  };
  let estadoEntrega = 'PENDIENTE';

  const txMock = {
    $queryRaw: jest.fn().mockResolvedValue([]),
    categoriaBodega: {
      findUnique: jest.fn().mockResolvedValue({ id: 'cat-1', nombre: 'Papelería' }),
    },
    insumoBodega: {
      findFirst: jest.fn().mockResolvedValue(null),
      findUnique: jest.fn().mockImplementation(async () => insumoMemoria),
      findMany: jest.fn().mockImplementation(async () => [insumoMemoria]),
      create: jest.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
        insumoMemoria = {
          ...insumoMemoria,
          existenciasCerradas: data.existenciasCerradas as number,
          unidadesSueltas: data.unidadesSueltas as number,
          saldoNormalizado: data.saldoNormalizado as number,
          inventarioInicialNormalizado: data.inventarioInicialNormalizado as number,
        };
        return insumoMemoria;
      }),
      update: jest.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
        insumoMemoria = {
          ...insumoMemoria,
          existenciasCerradas: (data.existenciasCerradas as number | undefined) ?? insumoMemoria.existenciasCerradas,
          unidadesSueltas: (data.unidadesSueltas as number | undefined) ?? insumoMemoria.unidadesSueltas,
          saldoNormalizado: (data.saldoNormalizado as number | undefined) ?? insumoMemoria.saldoNormalizado,
          inventarioInicialNormalizado: (data.inventarioInicialNormalizado as number | undefined) ?? insumoMemoria.inventarioInicialNormalizado,
        };
        return insumoMemoria;
      }),
    },
    entregaBodega: {
      create: jest.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'ent-1',
        estado: 'PENDIENTE',
        ...data,
        detalles: [{ id: 'det-ent-1', insumoId: 'ins-1', solicitada: 30 }],
      })),
      findUnique: jest.fn().mockImplementation(async () => ({
        id: 'ent-1',
        estado: estadoEntrega,
        detalles: [{ id: 'det-ent-1', insumoId: 'ins-1', solicitada: 30, insumo: insumoMemoria }],
      })),
      update: jest.fn().mockImplementation(async ({ data }: { data: { estado: string } }) => {
        estadoEntrega = data.estado;
        return { id: 'ent-1', estado: estadoEntrega };
      }),
    },
    entregaBodegaDetalle: {
      update: jest.fn().mockResolvedValue({}),
    },
  };

  const prismaMock = {
    ...txMock,
    $transaction: (fn: (tx: typeof txMock) => unknown) => fn(txMock),
  };

  const usuario = (id: string, permisos: string[], bodegas: string[]): UsuarioCosmos => ({
    id, permisos: new Set(permisos), aulas: new Set(), bodegas: new Set(bodegas), administrador: false,
  });

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }), AuthModule],
      controllers: [BodegaController, EntregasController],
      providers: [
        BodegaService,
        EntregasService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: EventosModulosParalelosService, useValue: { auditar: jest.fn().mockResolvedValue(undefined), notificarBodega: jest.fn().mockResolvedValue(undefined) } },
      ],
    }).overrideProvider(CosmosJwtService).useValue({
      activo: () => true,
      verificar: async (token: string) => {
        if (token === 'sin-bodega') return usuario('usr-bodega', ['BODEGA_CONSULTAR', 'BODEGA_INGRESAR'], []);
        return usuario('usr-bodega', ['BODEGA_CONSULTAR', 'BODEGA_INGRESAR', 'BODEGA_AJUSTAR', 'BODEGA_ENTREGAR'], ['BODEGA']);
      },
    }).compile();

    app = modulo.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => app.close());

  it('exige ámbito de bodega en Cosmos para consultar o modificar existencias', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/bodega/insumos')
      .set('Authorization', 'Bearer sin-bodega')
      .expect(403);
    expect(res.body.code).toBe('AMBITO_BODEGA_INSUFICIENTE');
  });

  it('ejecuta apertura, reabastecimiento, ajuste, filtro por nivel y entrega parcial con validación de saldo e idempotencia', async () => {
    const server = app.getHttpServer();

    // 1. Apertura de 1 caja: pasa a 9 cerradas + 50 sueltas, conservando 500 unidades
    const apertura = await request(server)
      .post('/api/v1/bodega/insumos/ins-1/aperturas')
      .set('Authorization', 'Bearer autorizado')
      .send({ cantidad: 1, actorId: 'usr-bodega' })
      .expect(201);
    expect(apertura.body).toMatchObject({ existenciasCerradas: 9, unidadesSueltas: 50, saldoNormalizado: 500 });

    // 2. Reabastecimiento de 2 cajas + 10 sueltas: actualiza base porcentual a 610
    const reabastecimiento = await request(server)
      .post('/api/v1/bodega/insumos/ins-1/reabastecimientos')
      .set('Authorization', 'Bearer autorizado')
      .send({ existenciasCerradas: 2, unidadesSueltas: 10, actorId: 'usr-bodega' })
      .expect(201);
    expect(reabastecimiento.body).toMatchObject({ existenciasCerradas: 12, unidadesSueltas: 10, saldoNormalizado: 610, inventarioInicialNormalizado: 610 });

    // 3. Ajuste físico con motivo y observación obligatoria
    const ajuste = await request(server)
      .post('/api/v1/bodega/insumos/ins-1/ajustes')
      .set('Authorization', 'Bearer autorizado')
      .send({ existenciasCerradas: 10, unidadesSueltas: 0, motivo: 'Arqueo mensual', observacion: 'Ajuste verificado en acta', actorId: 'usr-bodega' })
      .expect(201);
    expect(ajuste.body.saldoNormalizado).toBe(500);

    // 4. Consulta de insumos expone porcentaje y nivel, y filtra por nivel
    const listado = await request(server)
      .get('/api/v1/bodega/insumos?nivel=DISPONIBLE')
      .set('Authorization', 'Bearer autorizado')
      .expect(200);
    expect(listado.body).toHaveLength(1);
    expect(listado.body[0]).toMatchObject({ saldoNormalizado: 500, nivel: 'DISPONIBLE' });

    // 5. Crear y confirmar entrega parcial con observación (30 solicitadas, 20 entregadas -> saldo 480, estado CON_NOVEDAD)
    await request(server)
      .post('/api/v1/bodega/entregas')
      .set('Authorization', 'Bearer autorizado')
      .send({ receptorNombre: 'Docente externo', actorId: 'usr-bodega', detalles: [{ insumoId: 'ins-1', solicitada: 30 }] })
      .expect(201);

    const confirmacion = await request(server)
      .post('/api/v1/bodega/entregas/ent-1/confirmar')
      .set('Authorization', 'Bearer autorizado')
      .send({ actorId: 'usr-bodega', detalles: [{ detalleId: 'det-ent-1', entregada: 20, observacion: 'Entrega parcial acordada' }] })
      .expect(201);
    expect(confirmacion.body.estado).toBe('CON_NOVEDAD');
    expect(insumoMemoria.saldoNormalizado).toBe(480);

    // 6. Confirmación repetida no vuelve a descontar
    await request(server)
      .post('/api/v1/bodega/entregas/ent-1/confirmar')
      .set('Authorization', 'Bearer autorizado')
      .send({ actorId: 'usr-bodega', detalles: [{ detalleId: 'det-ent-1', entregada: 20, observacion: 'Reintento' }] })
      .expect(201);
    expect(insumoMemoria.saldoNormalizado).toBe(480);
  });
});
