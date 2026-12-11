import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/configure-app';
import { PrismaService } from '../../src/prisma/prisma.service';
import { ActivosApiService } from '../../src/modules/activos/contracts/activos-api.service';
import { ElementosService } from '../../src/modules/activos/elementos/elementos.service';

const describeConPostgres = process.env.TEST_DATABASE_URL ? describe : describe.skip;

describeConPostgres('Elementos HTTP con PostgreSQL', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let activos: ActivosApiService;
  let elementos: ElementosService;

  beforeAll(async () => {
    const db = new PrismaService({ datasourceUrl: process.env.TEST_DATABASE_URL });
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService).useValue(db).compile();
    app = modulo.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = db;
    activos = modulo.get(ActivosApiService);
    elementos = modulo.get(ElementosService);
  });

  afterAll(async () => { await app.close(); });

  it('aplica el ámbito de aula al listado, total, detalle e historial en PostgreSQL', async () => {
    const [aulaPermitida, aulaAjena] = await Promise.all([
      prisma.ubicacion.create({ data: { nombre: 'Aula ámbito permitida', tipo: 'AULA' } }),
      prisma.ubicacion.create({ data: { nombre: 'Aula ámbito ajena', tipo: 'AULA' } }),
    ]);
    const propio = await elementos.crear({ nombre: 'Equipo ámbito propio', ubicacionId: aulaPermitida.id, actorId: 'prueba' });
    const ajeno = await elementos.crear({ nombre: 'Equipo ámbito ajeno', ubicacionId: aulaAjena.id, actorId: 'prueba' });
    const pagina = await elementos.listar({ buscar: 'Equipo ámbito', pagina: 1, tamano: 10 }, [aulaPermitida.id]);
    expect(pagina).toMatchObject({ total: 1, items: [expect.objectContaining({ id: propio.id })] });
    await expect(elementos.detalle(ajeno.id, [aulaPermitida.id])).resolves.toBeNull();
    await expect(elementos.historial(ajeno.id, [aulaPermitida.id])).rejects.toMatchObject({ status: 404 });
    await expect(elementos.detalle(propio.id, [aulaPermitida.id])).resolves.toMatchObject({ id: propio.id });
  });

  it('pagina ubicaciones con valores por defecto, orden estable y límite validado', async () => {
    await prisma.ubicacion.createMany({ data: [
      { nombre: 'Aula paginada 1', tipo: 'AULA' }, { nombre: 'Aula paginada 2', tipo: 'AULA' },
    ] });
    const primera = await request(app.getHttpServer()).get('/api/v1/ubicaciones').query({ pagina: 1, tamano: 1 }).expect(200);
    const segunda = await request(app.getHttpServer()).get('/api/v1/ubicaciones').query({ pagina: 2, tamano: 1 }).expect(200);
    expect(primera.body).toMatchObject({ pagina: 1, tamano: 1, total: expect.any(Number) });
    expect(primera.body.items[0].id).not.toBe(segunda.body.items[0].id);
    await request(app.getHttpServer()).get('/api/v1/ubicaciones').expect(200)
      .expect(({ body }) => expect(body).toMatchObject({ pagina: 1, tamano: 25, items: expect.any(Array) }));
    await request(app.getHttpServer()).get('/api/v1/ubicaciones').query({ tamano: 101 }).expect(400)
      .expect(({ body }) => expect(body).toMatchObject({ code: 'CAMPO_INVALIDO', details: { campo: 'tamano' } }));
  });

  it('aplica filtros combinados y conserva la unicidad de placa e historia tras la baja', async () => {
    const ubicacion = await request(app.getHttpServer()).post('/api/v1/ubicaciones')
      .send({ nombre: 'Aula filtros', tipo: 'AULA' }).expect(201);
    await request(app.getHttpServer()).post('/api/v1/elementos').send({
      nombre: 'Alta no permitida', ubicacionId: ubicacion.body.id,
      estadoUbicacion: 'PENDIENTE_DE_UBICACION', actorId: 'prueba',
    }).expect(400).expect(({ body }) => {
      expect(body.code).toBe('ESTADO_UBICACION_NO_PERMITIDO_EN_ALTA_MANUAL');
      expect(body).toMatchObject({ statusCode: 400, details: {}, correlationId: expect.any(String) });
    });
    const alta = await request(app.getHttpServer()).post('/api/v1/elementos')
      .send({ nombre: 'Equipo filtros', placa: 'EQ-123', ubicacionId: ubicacion.body.id, actorId: 'prueba' })
      .expect(201);
    const id = alta.body.id as string;
    await request(app.getHttpServer()).get('/api/v1/elementos')
      .query({ buscar: id.toUpperCase(), aulaId: ubicacion.body.id, estado: 'NO_VERIFICADO', pagina: 1, tamano: 1 })
      .expect(200).expect(({ body }) => {
        expect(body.total).toBe(1);
        expect(body.items).toEqual([expect.objectContaining({ id })]);
      });
    await request(app.getHttpServer()).post('/api/v1/elementos')
      .send({ nombre: 'Duplicado', placa: 'eq 123', ubicacionId: ubicacion.body.id, actorId: 'prueba' })
      .expect(409).expect(({ body }) => expect(body).toMatchObject({ statusCode: 409, code: 'PLACA_DUPLICADA', correlationId: expect.any(String) }));
    await request(app.getHttpServer()).get('/api/v1/elementos')
      .query({ buscar: 'filtros', aulaId: ubicacion.body.id, estado: 'NO_VERIFICADO', pagina: 1, tamano: 1 })
      .expect(200).expect(({ body }) => {
        expect(body.total).toBe(1);
        expect(body.items).toEqual([expect.objectContaining({ id })]);
      });
    for (const estado of ['VIGENTE', 'NO_DETERMINADA', 'EN_UBICACION', 'SIN_FUNCIONARIO']) {
      await request(app.getHttpServer()).get('/api/v1/elementos')
        .query({ ubicacionId: ubicacion.body.id, estado }).expect(200)
        .expect(({ body }) => expect(body.items).toEqual([expect.objectContaining({ id })]));
    }
    await request(app.getHttpServer()).post(`/api/v1/elementos/${id}/observaciones`)
      .send({ texto: 'Historia conservada', actorId: 'prueba' }).expect(201);
    await activos.cambiarVigencia(id, false, 'baja-prueba', 'prueba');
    await request(app.getHttpServer()).get('/api/v1/elementos')
      .query({ ubicacionId: ubicacion.body.id, estado: 'VIGENTE' }).expect(200)
      .expect(({ body }) => expect(body.items).toEqual([]));
    await request(app.getHttpServer()).get(`/api/v1/elementos/${id}/historial`).expect(200)
      .expect(({ body }) => expect(body).toEqual(expect.arrayContaining([
        expect.objectContaining({ tipo: 'OBSERVACION', texto: 'Historia conservada' }),
        expect.objectContaining({ tipo: 'ESTADO', estados: expect.objectContaining({ administrativo: 'DADO_DE_BAJA' }) }),
      ])));
    await request(app.getHttpServer()).post('/api/v1/elementos')
      .send({ nombre: 'Nueva vigencia', placa: 'EQ123', ubicacionId: ubicacion.body.id, actorId: 'prueba' })
      .expect(201);
  });

  it('rechaza ubicaciones inexistentes y revierte una verificación con evidencia ajena', async () => {
    const ubicacion = await prisma.ubicacion.create({ data: { nombre: 'Aula transacción', tipo: 'AULA' } });
    const alta = await request(app.getHttpServer()).post('/api/v1/elementos')
      .send({ nombre: 'Equipo transacción', ubicacionId: ubicacion.id, actorId: 'prueba' }).expect(201);
    const id = alta.body.id as string;
    await request(app.getHttpServer()).get('/api/v1/elementos/00000000-0000-4000-8000-000000000000').expect(404)
      .expect(({ body }) => expect(body).toMatchObject({ statusCode: 404, code: 'ELEMENTO_NO_ENCONTRADO', correlationId: expect.any(String) }));
    await request(app.getHttpServer()).post('/api/v1/elementos').send({ nombre: 'sin ubicación', actorId: 'prueba' }).expect(400)
      .expect(({ body }) => expect(body).toMatchObject({ statusCode: 400, code: 'CAMPO_REQUERIDO', details: { campo: 'ubicacionId' } }));
    await expect(prisma.observacion.create({ data: {
      elementoId: '00000000-0000-4000-8000-000000000000', texto: 'Inválida', actorId: 'prueba',
    } })).rejects.toMatchObject({ code: 'P2003' } satisfies Partial<Prisma.PrismaClientKnownRequestError>);
    await expect(prisma.$transaction(async (tx) => {
      await tx.observacion.create({ data: { elementoId: id, texto: 'Debe revertirse', actorId: 'prueba' } });
      await tx.observacion.create({ data: {
        elementoId: '00000000-0000-4000-8000-000000000000', texto: 'Inválida', actorId: 'prueba',
      } });
    })).rejects.toMatchObject({ code: 'P2003' });
    expect(await prisma.observacion.count({ where: { elementoId: id, texto: 'Debe revertirse' } })).toBe(0);
    await request(app.getHttpServer()).post('/api/v1/elementos')
      .send({ nombre: 'Sin ubicación', ubicacionId: '00000000-0000-4000-8000-000000000000', actorId: 'prueba' })
      .expect(404);
    await request(app.getHttpServer()).post(`/api/v1/elementos/${id}/verificaciones`).send({
      ubicacionObservadaId: ubicacion.id, estadoAdministrativo: 'VIGENTE', estadoOperativo: 'FUNCIONANDO',
      estadoObsolescencia: 'NO_OBSOLETO', estadoUbicacion: 'EN_UBICACION', estadoResponsabilidad: 'PENDIENTE',
      evidenciaIds: ['00000000-0000-4000-8000-000000000000'], actorId: 'prueba',
    }).expect(409);
    expect(await prisma.verificacion.count({ where: { elementoId: id } })).toBe(0);
    expect((await prisma.elemento.findUniqueOrThrow({ where: { id } })).estadoOperativo).toBe('NO_VERIFICADO');
  });

  it('valida la referencia y los metadatos de archivos de evidencia', async () => {
    const ubicacion = await prisma.ubicacion.create({ data: { nombre: 'Aula evidencia', tipo: 'AULA' } });
    const alta = await request(app.getHttpServer()).post('/api/v1/elementos')
      .send({ nombre: 'Elemento evidencia', ubicacionId: ubicacion.id, actorId: 'prueba' }).expect(201);
    const id = alta.body.id as string;
    const datos = { nombre: 'archivo.png', mime: 'image/png', actorId: 'prueba' };
    await request(app.getHttpServer()).post(`/api/v1/elementos/${id}/evidencias`)
      .send({ ...datos, referenciaAlmacenamiento: 'ruta-libre' }).expect(400);
    await request(app.getHttpServer()).post(`/api/v1/elementos/${id}/evidencias`)
      .send({ ...datos, referenciaAlmacenamiento: '00000000-0000-4000-8000-000000000000' }).expect(404);
    const archivo = await prisma.archivoAlmacenado.create({ data: {
      tipo: 'FOTOGRAFIA', nombreOriginal: 'archivo.png', mime: 'image/png', extension: '.png',
      tamanoBytes: 1, sha256: 'a'.repeat(64), rutaLogica: `prueba/${id}`, autorId: 'prueba',
    } });
    await request(app.getHttpServer()).post(`/api/v1/elementos/${id}/evidencias`)
      .send({ ...datos, referenciaAlmacenamiento: archivo.id }).expect(404);
    await prisma.archivoAlmacenado.update({ where: { id: archivo.id }, data: { tipo: 'EVIDENCIA' } });
    await request(app.getHttpServer()).post(`/api/v1/elementos/${id}/evidencias`)
      .send({ ...datos, nombre: 'otro.png', referenciaAlmacenamiento: archivo.id }).expect(400);
    await request(app.getHttpServer()).post(`/api/v1/elementos/${id}/evidencias`)
      .send({ ...datos, referenciaAlmacenamiento: archivo.id }).expect(201);
    const evidencia = await prisma.evidencia.findFirstOrThrow({ where: { elementoId: id } });
    expect(evidencia.archivoAlmacenadoId).toBe(archivo.id);
    await expect(prisma.archivoAlmacenado.delete({ where: { id: archivo.id } })).rejects.toThrow(/Evidencia_archivoAlmacenadoId_fkey/);
    await expect(prisma.$transaction(async (tx) => {
      await tx.auditoriaEvento.create({ data: { actorId: 'prueba', accion: 'CREATE', entidad: 'PruebaFK',
        entidadId: id, fuente: 'prueba', correlationId: 'rollback-evidencia' } });
      await tx.evidencia.create({ data: { elementoId: id, referenciaAlmacenamiento: 'sin archivo', nombre: 'x', mime: 'image/png',
        actorId: 'prueba', archivoAlmacenadoId: '00000000-0000-4000-8000-000000000000' } });
    })).rejects.toMatchObject({ code: 'P2003' });
    expect(await prisma.auditoriaEvento.count({ where: { correlationId: 'rollback-evidencia', entidadId: id } })).toBe(0);
  });
});
