import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/configure-app';
import { PrismaService } from '../../src/prisma/prisma.service';
import { CosmosJwtService } from '../../src/platform/auth/cosmos-jwt.service';
import type { UsuarioCosmos } from '../../src/platform/auth/auth.contract';
import { ElementosService } from '../../src/modules/activos/elementos/elementos.service';

const url = process.env.TEST_DATABASE_URL;
const describeAislado = url?.includes('schema=test_activos_') && process.env.TEST_DATABASE_CONFIRMED === 'true'
  ? describe : describe.skip;

describeAislado('Autorización de escrituras y RF-012 con PostgreSQL', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let aulaA: string;
  let aulaB: string;
  let elementoA: string;
  let elementoB: string;
  let profesorId: string;
  let archivoId: string;
  const rf: Record<string, string> = {};
  const autorizacion = (token: string) => ({ Authorization: `Bearer ${token}` });
  const actor = (id: string, permisos: string[], aulas: string[]): UsuarioCosmos => ({
    id, permisos: new Set(permisos), aulas: new Set(aulas), bodegas: new Set(), administrador: false,
  });
  const ids = (respuesta: { body: { items: Array<{ id: string }> } }) =>
    respuesta.body.items.map((item) => item.id).sort();

  beforeAll(async () => {
    if (!url || !new URL(url).searchParams.get('schema')?.startsWith('test_activos_')) {
      throw new Error('Use npm run verify:activos-auth-db-e2e con una base de pruebas confirmada.');
    }
    prisma = new PrismaService({ datasourceUrl: url });
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService).useValue(prisma)
      .overrideProvider(CosmosJwtService).useValue({
        activo: () => true,
        verificar: async (token: string) => {
          if (token === 'sin-permiso') return actor('sin-permiso', [], [aulaA]);
          if (token === 'aula-a') return actor('usuario-a', ['ELEMENTO_CREAR', 'ELEMENTO_EDITAR', 'INVENTARIO_VERIFICAR'], [aulaA]);
          if (token === 'gestor') return actor('gestor-global', ['INVENTARIO_PROFESOR_GESTIONAR'], ['*']);
          throw new Error('Token de prueba desconocido');
        },
      }).compile();
    app = modulo.createNestApplication();
    configureApp(app);
    await app.init();
    const [a, b] = await Promise.all([
      prisma.ubicacion.create({ data: { nombre: 'Aula A RF012', tipo: 'AULA' } }),
      prisma.ubicacion.create({ data: { nombre: 'Aula B RF012', tipo: 'AULA' } }),
    ]);
    aulaA = a.id;
    aulaB = b.id;
    const elementos = modulo.get(ElementosService);
    elementoB = (await elementos.crear({ nombre: 'Equipo B', placa: `B-${randomUUID()}`, ubicacionId: aulaB, actorId: 'fixture' })).id;
    for (const [clave, placa] of [['r1', null], ['r2', 'RF-2'], ['r3', 'RF-3'], ['r4', 'RF-4']] as const) {
      rf[clave] = (await elementos.crear({ nombre: `Pendiente ${clave}`, placa, ubicacionId: aulaA, actorId: 'fixture' })).id;
    }
    for (const clave of ['r1', 'r4']) {
      await prisma.asignacionResponsable.create({ data: {
        elementoId: rf[clave], estado: 'SIN_FUNCIONARIO', fuente: 'CONCILIACION',
        fuenteId: 'fixture', actorId: 'fixture', vigenteDesde: new Date('2026-10-01'),
      } });
    }
    await prisma.asignacionResponsable.create({ data: {
      elementoId: rf.r3, estado: 'SIN_FUNCIONARIO', fuente: 'CONCILIACION',
      fuenteId: 'historica', actorId: 'fixture', vigenteDesde: new Date('2026-09-01'),
      vigenteHasta: new Date('2026-09-02'),
    } });
    const alertas = [
      ['r1', 'ALTA', 'ABIERTA'], ['r1', 'MEDIA', 'ABIERTA'],
      ['r2', 'MEDIA', 'RESUELTA'], ['r3', 'ALTA', 'RESUELTA'], ['r4', 'BAJA', 'ABIERTA'],
    ] as const;
    for (const [clave, severidad, estado] of alertas) {
      await prisma.alertaCondicion.create({ data: {
        clave: `rf012:${randomUUID()}`, tipo: 'RESPONSABLE_MULTIPLE', severidad, estado,
        recursoTipo: 'Elemento', recursoId: rf[clave], ambito: `ubicacion:${aulaA}`,
      } });
    }
    profesorId = (await prisma.profesorResponsable.create({ data: { nombre: 'Profesor RF012' } })).id;
    archivoId = (await prisma.archivoAlmacenado.create({ data: {
      tipo: 'IMPORTACION', nombreOriginal: 'inventario.pdf', mime: 'application/pdf', extension: '.pdf',
      tamanoBytes: 1, sha256: '0'.repeat(64), rutaLogica: `importacion/${randomUUID()}.pdf`, autorId: 'gestor-global',
    } })).id;
  });

  afterAll(async () => { if (app) await app.close(); });

  it('exige token y permiso; el alta autorizada registra el actor del JWT', async () => {
    const cuerpo = { nombre: 'Equipo A', placa: `A-${randomUUID()}`, ubicacionId: aulaA, actorId: 'suplantador' };
    const antes = await prisma.elemento.count();
    await request(app.getHttpServer()).post('/api/v1/elementos').send(cuerpo).expect(401);
    await request(app.getHttpServer()).post('/api/v1/elementos').set(autorizacion('sin-permiso')).send(cuerpo).expect(403);
    expect(await prisma.elemento.count()).toBe(antes);
    const creado = await request(app.getHttpServer()).post('/api/v1/elementos')
      .set(autorizacion('aula-a')).send(cuerpo).expect(201);
    elementoA = creado.body.id as string;
    const asignacion = await prisma.asignacionUbicacion.findFirst({ where: { elementoId: elementoA } });
    expect(asignacion?.actorId).toBe('usuario-a');
    expect(await prisma.estadoHistoricoElemento.findFirst({ where: { elementoId: elementoA }, select: { actorId: true } }))
      .toMatchObject({ actorId: 'usuario-a' });
  });

  it('rechaza una escritura fuera del aula sin modificar negocio ni auditar éxito', async () => {
    const antes = await prisma.observacion.count({ where: { elementoId: elementoB } });
    const auditorias = await prisma.auditoriaEvento.count({ where: { actorId: 'usuario-a', entidad: 'Observacion' } });
    await request(app.getHttpServer()).post(`/api/v1/elementos/${elementoB}/observaciones`)
      .set(autorizacion('aula-a')).send({ texto: 'No autorizado', actorId: 'suplantador' }).expect(403);
    expect(await prisma.observacion.count({ where: { elementoId: elementoB } })).toBe(antes);
    expect(await prisma.auditoriaEvento.count({ where: { actorId: 'usuario-a', entidad: 'Observacion' } })).toBe(auditorias);
  });

  it('persiste el actor auténtico en observación y auditoría de un aula autorizada', async () => {
    const respuesta = await request(app.getHttpServer()).post(`/api/v1/elementos/${elementoA}/observaciones`)
      .set(autorizacion('aula-a')).send({ texto: 'Revisión autorizada', actorId: 'suplantador' }).expect(201);
    expect(respuesta.body.actorId).toBe('usuario-a');
    expect(await prisma.auditoriaEvento.findFirst({ where: { entidad: 'Observacion', entidadId: respuesta.body.id }, select: { actorId: true } }))
      .toMatchObject({ actorId: 'usuario-a' });
  });

  it('aplica filtros individuales y combinados sobre identificadores reales', async () => {
    await request(app.getHttpServer()).get('/api/v1/conciliacion/pendientes').expect(401);
    await request(app.getHttpServer()).get('/api/v1/conciliacion/pendientes')
      .set(autorizacion('aula-a')).expect(403);
    const consultar = async (filtros: Record<string, string>) => request(app.getHttpServer())
      .get('/api/v1/conciliacion/pendientes').set(autorizacion('gestor')).query(filtros).expect(200);
    const alta = await consultar({ severidad: 'ALTA' });
    expect(ids(alta)).toEqual([rf.r1, rf.r3].sort());
    expect(alta.body.total).toBe(2);
    const abiertas = await consultar({ estadoRevision: 'ABIERTA' });
    expect(ids(abiertas)).toEqual([rf.r1, rf.r4].sort());
    expect(abiertas.body.total).toBe(2);
    const combinadas = await consultar({ severidad: 'ALTA', estadoRevision: 'ABIERTA' });
    expect(ids(combinadas)).toEqual([rf.r1]);
    expect(combinadas.body.total).toBe(1);
    expect(combinadas.body.items[0].alertas[0].severidad).toBe('ALTA');
    const origen = await consultar({ origen: 'CONCILIACION' });
    expect(ids(origen)).toEqual([rf.r1, rf.r4].sort());
    const placa = await consultar({ campoFaltante: 'placa' });
    expect(ids(placa)).toEqual([rf.r1]);
    const origenYPlaca = await consultar({ origen: 'CONCILIACION', campoFaltante: 'placa' });
    expect(ids(origenYPlaca)).toEqual([rf.r1]);
    const resueltas = await consultar({ severidad: 'ALTA', estadoRevision: 'RESUELTA' });
    expect(ids(resueltas)).toEqual([rf.r3]);
    expect(ids(origen)).not.toContain(rf.r3);
    const vacia = await consultar({ severidad: 'BAJA', estadoRevision: 'RESUELTA' });
    expect(vacia.body).toMatchObject({ items: [], total: 0 });
  });

  it('pagina sin duplicar elementos con varias alertas y rechaza filtros inválidos', async () => {
    const paginas: string[] = [];
    for (let pagina = 1; pagina <= 3; pagina++) {
      const respuesta = await request(app.getHttpServer()).get('/api/v1/conciliacion/pendientes')
        .set(autorizacion('gestor')).query({ pagina, tamano: 2 }).expect(200);
      expect(respuesta.body.total).toBe(6);
      paginas.push(...ids(respuesta));
    }
    expect(paginas.sort()).toEqual([elementoA, elementoB, rf.r1, rf.r2, rf.r3, rf.r4].sort());
    expect(new Set(paginas).size).toBe(6);
    for (const [campo, valor] of [['origen', 'DESCONOCIDO'], ['campoFaltante', 'otro'],
      ['severidad', 'CRITICA'], ['estadoRevision', 'CERRADA']] as const) {
      const respuesta = await request(app.getHttpServer()).get('/api/v1/conciliacion/pendientes')
        .set(autorizacion('gestor')).query({ [campo]: valor }).expect(400);
      expect(respuesta.body.code).toBe('CAMPO_INVALIDO');
    }
  });

  it('reserva carga oficial y conciliación al permiso global y audita al gestor', async () => {
    const cuerpo = { profesorResponsableId: profesorId, referenciaArchivo: archivoId,
      fechaFuente: '2026-10-01T00:00:00.000Z', actorId: 'suplantador',
      filas: [{ numeroFila: 1, placa: 'RF-2', descripcionLiteral: 'Equipo oficial' }] };
    const antes = await prisma.inventarioProfesor.count();
    const auditoriasAntes = await prisma.auditoriaEvento.count({ where: { entidad: 'InventarioProfesor' } });
    await request(app.getHttpServer()).post('/api/v1/inventarios-profesores')
      .set(autorizacion('aula-a')).send(cuerpo).expect(403);
    expect(await prisma.inventarioProfesor.count()).toBe(antes);
    expect(await prisma.auditoriaEvento.count({ where: { entidad: 'InventarioProfesor' } })).toBe(auditoriasAntes);
    const inventario = await request(app.getHttpServer()).post('/api/v1/inventarios-profesores')
      .set(autorizacion('gestor')).send(cuerpo).expect(201);
    expect(inventario.body.autorId).toBe('gestor-global');
    expect(await prisma.auditoriaEvento.findFirst({ where: { entidad: 'InventarioProfesor', entidadId: inventario.body.id }, select: { actorId: true } }))
      .toMatchObject({ actorId: 'gestor-global' });
    await request(app.getHttpServer()).post(`/api/v1/conciliacion/elementos/${rf.r2}`)
      .set(autorizacion('aula-a')).send({ actorId: 'suplantador' }).expect(403);
    await request(app.getHttpServer()).post(`/api/v1/conciliacion/elementos/${rf.r2}`)
      .set(autorizacion('gestor')).send({ actorId: 'suplantador' }).expect(201);
    expect(await prisma.auditoriaEvento.findFirst({ where: { entidad: 'Conciliacion', entidadId: rf.r2 },
      orderBy: { creadoEn: 'desc' }, select: { actorId: true } })).toMatchObject({ actorId: 'gestor-global' });
  });
});
