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
import { ACTIVOS_API } from '../../src/modules/activos/contracts/activos-api';
import type { ActivosApi } from '../../src/modules/activos/contracts/activos-api';
import { MovimientosInternosController } from '../../src/modules/modulos-paralelos/movimientos-internos.controller';
import { MovimientosInternosService } from '../../src/modules/modulos-paralelos/movimientos-internos.service';
import { EventosModulosParalelosService } from '../../src/modules/modulos-paralelos/eventos-modulos-paralelos.service';

describe('Movimientos internos — recorrido completo e2e (varios orígenes, 9/10 confirmados, novedad, resolución e idempotencia)', () => {
  let app: INestApplication<App>;

  const estadoElementos = new Map<string, { id: string; ubicacionActualId: string; estadoUbicacion: string; estadoAdministrativo: string }>();
  const detallesMemoria = new Map<string, { id: string; movimientoId: string; elementoId: string; origenId: string; estado: string; novedad: string | null; ubicacionFinalId: string | null }>();
  let estadoMovimiento = 'ABIERTO';

  const inicializarDiezElementos = () => {
    estadoElementos.clear();
    detallesMemoria.clear();
    estadoMovimiento = 'ABIERTO';
    for (let i = 1; i <= 10; i++) {
      const id = `elem-${i}`;
      const origenId = i <= 5 ? 'aula-origen-1' : 'aula-origen-2';
      estadoElementos.set(id, { id, ubicacionActualId: origenId, estadoUbicacion: 'EN_UBICACION', estadoAdministrativo: 'VIGENTE' });
    }
  };

  const cambiarUbicacion = jest.fn().mockImplementation(async ({ elementoId, ubicacionDestinoId }: { elementoId: string; ubicacionDestinoId: string }) => {
    const actual = estadoElementos.get(elementoId)!;
    estadoElementos.set(elementoId, { ...actual, ubicacionActualId: ubicacionDestinoId, estadoUbicacion: 'EN_UBICACION' });
    return estadoElementos.get(elementoId);
  });

  const cambiarEstadoUbicacion = jest.fn().mockImplementation(async ({ elementoId, estadoDestino }: { elementoId: string; estadoDestino: string }) => {
    const actual = estadoElementos.get(elementoId)!;
    estadoElementos.set(elementoId, { ...actual, estadoUbicacion: estadoDestino });
    return estadoElementos.get(elementoId);
  });

  const activosMock: Partial<ActivosApi> = {
    ubicacionVigente: jest.fn().mockImplementation(async (id: string) => (['aula-origen-1', 'aula-origen-2', 'aula-destino'].includes(id) ? { id, nombre: id } : null)),
    resumenPorIds: jest.fn().mockImplementation(async (ids: readonly string[]) => ids.map((id) => estadoElementos.get(id)).filter(Boolean)),
    cambiarUbicacion,
    cambiarEstadoUbicacion,
  };

  const eventosMock = {
    auditar: jest.fn().mockResolvedValue(undefined),
    novedadMovimiento: jest.fn().mockResolvedValue(undefined),
    resolverNovedadMovimiento: jest.fn().mockResolvedValue(undefined),
    notificarMovimiento: jest.fn().mockResolvedValue(undefined),
  };

  const txMock = {
    movimientoInterno: {
      create: jest.fn().mockImplementation(async ({ data }: { data: { destinoId: string; actorId: string; detalles: { create: Array<{ elementoId: string; origenId: string }> } } }) => {
        const creados = data.detalles.create.map((d, idx) => {
          const det = { id: `det-${idx + 1}`, movimientoId: 'mov-10', elementoId: d.elementoId, origenId: d.origenId, estado: 'EN_TRANSITO', novedad: null, ubicacionFinalId: null };
          detallesMemoria.set(det.id, det);
          return det;
        });
        return { id: 'mov-10', destinoId: data.destinoId, actorId: data.actorId, estado: estadoMovimiento, detalles: creados };
      }),
      update: jest.fn().mockImplementation(async ({ data }: { data: { estado: string } }) => {
        estadoMovimiento = data.estado;
        return { id: 'mov-10', estado: estadoMovimiento };
      }),
    },
    movimientoInternoDetalle: {
      findFirst: jest.fn().mockImplementation(async ({ where }: { where: { id: string; movimientoId: string } }) => {
        const d = detallesMemoria.get(where.id);
        return d ? { ...d, movimiento: { id: where.movimientoId, destinoId: 'aula-destino', estado: estadoMovimiento } } : null;
      }),
      update: jest.fn().mockImplementation(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const actual = detallesMemoria.get(where.id)!;
        const actualizado = { ...actual, ...data } as typeof actual;
        detallesMemoria.set(where.id, actualizado);
        return { ...actualizado, movimiento: { id: 'mov-10', destinoId: 'aula-destino', estado: estadoMovimiento } };
      }),
      count: jest.fn().mockImplementation(async () => {
        let pendientes = 0;
        for (const det of detallesMemoria.values()) {
          if (det.estado === 'EN_TRANSITO' || det.estado === 'CON_NOVEDAD') pendientes++;
        }
        return pendientes;
      }),
    },
  };

  const usuario = (id: string, permisos: string[], aulas: string[]): UsuarioCosmos => ({
    id, permisos: new Set(permisos), aulas: new Set(aulas), bodegas: new Set(), administrador: false,
  });

  beforeAll(async () => {
    inicializarDiezElementos();
    const modulo = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }), AuthModule],
      controllers: [MovimientosInternosController],
      providers: [
        MovimientosInternosService,
        { provide: PrismaService, useValue: { $transaction: (fn: (tx: typeof txMock) => unknown) => fn(txMock) } },
        { provide: ACTIVOS_API, useValue: activosMock },
        { provide: EventosModulosParalelosService, useValue: eventosMock },
      ],
    }).overrideProvider(CosmosJwtService).useValue({
      activo: () => true,
      verificar: async (token: string) => {
        if (token === 'ajeno') return usuario('usr-ajeno', ['MOVIMIENTO_INICIAR', 'MOVIMIENTO_RESOLVER'], ['aula-ajena']);
        if (token === 'encargado-origenes') return usuario('usr-origen', ['MOVIMIENTO_INICIAR', 'MOVIMIENTO_RESOLVER'], ['aula-origen-1', 'aula-origen-2', 'aula-destino']);
        if (token === 'encargado-destino') return usuario('usr-destino', ['MOVIMIENTO_CONFIRMAR'], ['aula-destino']);
        return usuario('admin', ['INVENTARIO_CONSULTAR'], ['*']);
      },
    }).compile();

    app = modulo.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => app.close());

  it('rechaza que un usuario no encargado de las aulas de origen inicie el movimiento', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/movimientos-internos')
      .set('Authorization', 'Bearer ajeno')
      .send({
        destinoId: 'aula-destino',
        actorId: 'usr-ajeno',
        elementos: [{ elementoId: 'elem-1', origenId: 'aula-origen-1' }],
      })
      .expect(403);
    expect(res.body.code).toBe('AMBITO_AULA_INSUFICIENTE');
  });

  it('crea un movimiento con 10 elementos de varias aulas autorizadas, confirma 9 al destino, deja el 10.º con novedad y lo resuelve desde origen de forma idempotente', async () => {
    const elementosPayload = Array.from({ length: 10 }, (_, i) => ({
      elementoId: `elem-${i + 1}`,
      origenId: i + 1 <= 5 ? 'aula-origen-1' : 'aula-origen-2',
    }));

    const creacion = await request(app.getHttpServer())
      .post('/api/v1/movimientos-internos')
      .set('Authorization', 'Bearer encargado-origenes')
      .send({ destinoId: 'aula-destino', actorId: 'usr-origen', elementos: elementosPayload })
      .expect(201);

    expect(creacion.body.detalles).toHaveLength(10);

    // Confirmar los primeros 9 elementos en el destino
    for (let i = 1; i <= 9; i++) {
      await request(app.getHttpServer())
        .post('/api/v1/movimientos-internos/mov-10/confirmaciones')
        .set('Authorization', 'Bearer encargado-destino')
        .send({ detalleId: `det-${i}`, actorId: 'usr-destino', recibido: true })
        .expect(201);
      expect(estadoElementos.get(`elem-${i}`)?.ubicacionActualId).toBe('aula-destino');
    }

    // El 10.º elemento exige observación cuando recibido es false
    await request(app.getHttpServer())
      .post('/api/v1/movimientos-internos/mov-10/confirmaciones')
      .set('Authorization', 'Bearer encargado-destino')
      .send({ detalleId: 'det-10', actorId: 'usr-destino', recibido: false })
      .expect(400);

    // Marcar el 10.º elemento con novedad: permanece en su ubicación de origen sin confirmar en destino y el movimiento sigue ABIERTO
    await request(app.getHttpServer())
      .post('/api/v1/movimientos-internos/mov-10/confirmaciones')
      .set('Authorization', 'Bearer encargado-destino')
      .send({ detalleId: 'det-10', actorId: 'usr-destino', recibido: false, observacion: 'No llegó físicamente al laboratorio' })
      .expect(201);

    expect(estadoElementos.get('elem-10')?.ubicacionActualId).toBe('aula-origen-2');
    expect(estadoElementos.get('elem-10')?.estadoUbicacion).toBe('CON_NOVEDAD_DE_TRASLADO');
    expect(estadoMovimiento).toBe('ABIERTO');

    // Reintento de confirmación sobre det-1 no duplica cambio de ubicación
    const llamadasAntes = cambiarUbicacion.mock.calls.length;
    await request(app.getHttpServer())
      .post('/api/v1/movimientos-internos/mov-10/confirmaciones')
      .set('Authorization', 'Bearer encargado-destino')
      .send({ detalleId: 'det-1', actorId: 'usr-destino', recibido: true })
      .expect(201);
    expect(cambiarUbicacion.mock.calls.length).toBe(llamadasAntes);

    // Usuario ajeno no puede resolver la novedad del 10.º elemento
    await request(app.getHttpServer())
      .post('/api/v1/movimientos-internos/mov-10/novedades/det-10/resolver')
      .set('Authorization', 'Bearer ajeno')
      .send({ actorId: 'usr-ajeno', ubicacionFinalId: 'aula-origen-2', observacion: 'Intento no autorizado' })
      .expect(403);

    // El encargado de origen resuelve la novedad y el movimiento se cierra
    await request(app.getHttpServer())
      .post('/api/v1/movimientos-internos/mov-10/novedades/det-10/resolver')
      .set('Authorization', 'Bearer encargado-origenes')
      .send({ actorId: 'usr-origen', decision: 'RETORNO_ORIGEN', ubicacionFinalId: 'aula-origen-2', observacion: 'El equipo permaneció en el gabinete de origen' })
      .expect(201);

    expect(detallesMemoria.get('det-10')?.estado).toBe('RESUELTO');
    expect(estadoMovimiento).toBe('CERRADO');

    // Reintentar la resolución ya aplicada es idempotente
    const llamadasDespuesResolucion = cambiarUbicacion.mock.calls.length;
    await request(app.getHttpServer())
      .post('/api/v1/movimientos-internos/mov-10/novedades/det-10/resolver')
      .set('Authorization', 'Bearer encargado-origenes')
      .send({ actorId: 'usr-origen', ubicacionFinalId: 'aula-origen-2', observacion: 'Reintento idempotente' })
      .expect(201);
    expect(cambiarUbicacion.mock.calls.length).toBe(llamadasDespuesResolucion);
  });
});
