import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { configureApp } from '../../src/configure-app';
import { AuthModule } from '../../src/platform/auth/auth.module';
import { CosmosJwtService } from '../../src/platform/auth/cosmos-jwt.service';
import type { UsuarioCosmos } from '../../src/platform/auth/auth.contract';
import { LaiController } from '../../src/modules/activos/lai/lai.controller';
import { LaiService } from '../../src/modules/activos/lai/lai.service';
import { HojasVidaController } from '../../src/modules/activos/hojas-vida/hojas-vida.controller';
import { HojasVidaService } from '../../src/modules/activos/hojas-vida/hojas-vida.service';
import { ElementosController } from '../../src/modules/activos/elementos/elementos.controller';
import { ElementosService } from '../../src/modules/activos/elementos/elementos.service';
import { UbicacionesController } from '../../src/modules/activos/ubicaciones/ubicaciones.controller';
import { UbicacionesService } from '../../src/modules/activos/ubicaciones/ubicaciones.service';

describe('Autorización de previsualización LAI', () => {
  let app: INestApplication<App>;
  const previsualizar = jest.fn().mockResolvedValue({ aulaId: 'aula-1', filas: [], advertencias: [] });
  const elegibles = jest.fn().mockResolvedValue([]);
  const lote = jest.fn().mockResolvedValue({ aulaId: 'aula-1', documentos: [], excluidos: [] });
  const hoja = jest.fn().mockResolvedValue({ evaluacion: { elegible: false }, documento: null });
  const listarElementos = jest.fn().mockResolvedValue({ items: [], total: 0, pagina: 1, tamano: 25 });
  const detalleElemento = jest.fn().mockResolvedValue({ id: 'elemento-1' });
  const historialElemento = jest.fn().mockResolvedValue([]);
  const listarUbicaciones = jest.fn().mockResolvedValue({ items: [], total: 0, pagina: 1, tamano: 25 });
  const usuario = (permisos: string[], aulas: string[]): UsuarioCosmos => ({
    id: 'usuario-1', permisos: new Set(permisos), aulas: new Set(aulas),
    bodegas: new Set(), administrador: false,
  });

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }), AuthModule],
      controllers: [LaiController, HojasVidaController, ElementosController, UbicacionesController],
      providers: [
        { provide: LaiService, useValue: { previsualizar } },
        { provide: HojasVidaService, useValue: { elegibles, previsualizarLote: lote, elemento: hoja } },
        { provide: ElementosService, useValue: { listar: listarElementos, detalle: detalleElemento, historial: historialElemento } },
        { provide: UbicacionesService, useValue: { listar: listarUbicaciones } },
      ],
    }).overrideProvider(CosmosJwtService).useValue({
      activo: () => true,
      verificar: async (token: string) => token === 'sin-permiso'
        ? usuario([], ['aula-1'])
        : token === 'otra-aula'
          ? usuario(['DOCUMENTO_LAI_GENERAR', 'DOCUMENTO_HOJA_VIDA_GENERAR', 'INVENTARIO_CONSULTAR'], ['aula-2'])
          : usuario(['DOCUMENTO_LAI_GENERAR', 'DOCUMENTO_HOJA_VIDA_GENERAR', 'INVENTARIO_CONSULTAR'], ['aula-1']),
    }).compile();
    app = modulo.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => app.close());

  const ruta = '/api/v1/lai/previsualizacion?aulaId=aula-1&fechaCorte=2026-10-31T00:00:00.000Z';

  it('exige JWT', async () => {
    const respuesta = await request(app.getHttpServer()).get(ruta).expect(401);
    expect(respuesta.body.code).toBe('TOKEN_REQUERIDO');
  });

  it('exige el permiso documental publicado', async () => {
    const respuesta = await request(app.getHttpServer()).get(ruta)
      .set('Authorization', 'Bearer sin-permiso').expect(403);
    expect(respuesta.body.code).toBe('PERMISO_INSUFICIENTE');
  });

  it('rechaza un aula fuera del ámbito del usuario', async () => {
    const respuesta = await request(app.getHttpServer()).get(ruta)
      .set('Authorization', 'Bearer otra-aula').expect(403);
    expect(respuesta.body.code).toBe('AMBITO_AULA_INSUFICIENTE');
    expect(previsualizar).not.toHaveBeenCalled();
  });

  it('permite previsualizar un aula autorizada', async () => {
    const respuesta = await request(app.getHttpServer()).get(ruta)
      .set('Authorization', 'Bearer autorizado').expect(200);
    expect(respuesta.body.aulaId).toBe('aula-1');
    expect(previsualizar).toHaveBeenCalledWith('aula-1', new Date('2026-10-31T00:00:00.000Z'));
  });

  it('restringe elegibilidad y lote de hojas de vida por permiso y aula', async () => {
    await request(app.getHttpServer()).get('/api/v1/hojas-vida/elegibles?aulaId=aula-1')
      .set('Authorization', 'Bearer sin-permiso').expect(403);
    await request(app.getHttpServer()).get('/api/v1/hojas-vida/previsualizacion-lote?aulaId=aula-1')
      .set('Authorization', 'Bearer otra-aula').expect(403);
    expect(elegibles).not.toHaveBeenCalled();
    expect(lote).not.toHaveBeenCalled();
    await request(app.getHttpServer()).get('/api/v1/hojas-vida/elegibles?aulaId=aula-1')
      .set('Authorization', 'Bearer autorizado').expect(200);
    await request(app.getHttpServer()).get('/api/v1/hojas-vida/previsualizacion-lote?aulaId=aula-1')
      .set('Authorization', 'Bearer autorizado').expect(200);
  });

  it('pasa el ámbito del JWT a la consulta individual de hoja de vida', async () => {
    await request(app.getHttpServer()).get('/api/v1/hojas-vida/elementos/elemento-1')
      .set('Authorization', 'Bearer autorizado').expect(200);
    expect(hoja).toHaveBeenCalledWith('elemento-1', ['aula-1']);
  });

  it('exige JWT y permiso para leer elementos', async () => {
    await request(app.getHttpServer()).get('/api/v1/elementos').expect(401);
    await request(app.getHttpServer()).get('/api/v1/elementos')
      .set('Authorization', 'Bearer sin-permiso').expect(403);
    expect(listarElementos).not.toHaveBeenCalled();
  });

  it('pasa el ámbito del JWT a listado, detalle e historial', async () => {
    const servidor = app.getHttpServer();
    await request(servidor).get('/api/v1/elementos').set('Authorization', 'Bearer autorizado').expect(200);
    await request(servidor).get('/api/v1/elementos/elemento-1').set('Authorization', 'Bearer autorizado').expect(200);
    await request(servidor).get('/api/v1/elementos/elemento-1/historial').set('Authorization', 'Bearer autorizado').expect(200);
    expect(listarElementos).toHaveBeenCalledWith(expect.objectContaining({ pagina: 1, tamano: 25 }), ['aula-1']);
    expect(detalleElemento).toHaveBeenCalledWith('elemento-1', ['aula-1']);
    expect(historialElemento).toHaveBeenCalledWith('elemento-1', ['aula-1']);
  });

  it('exige permiso y pasa el ámbito a la paginación de ubicaciones', async () => {
    await request(app.getHttpServer()).get('/api/v1/ubicaciones')
      .set('Authorization', 'Bearer sin-permiso').expect(403);
    await request(app.getHttpServer()).get('/api/v1/ubicaciones')
      .set('Authorization', 'Bearer autorizado').expect(200);
    expect(listarUbicaciones).toHaveBeenCalledWith(1, 25, ['aula-1']);
  });
});
