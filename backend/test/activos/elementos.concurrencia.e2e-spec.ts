import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/configure-app';
import { PrismaService } from '../../src/prisma/prisma.service';
import { ActivosApiService } from '../../src/modules/activos/contracts/activos-api.service';
import { EstadoUbicacion } from '../../src/modules/activos/domain/estados';
import { ConciliacionService } from '../../src/modules/activos/conciliacion/conciliacion.service';
import { InventariosProfesoresService } from '../../src/modules/activos/inventarios-profesores/inventarios-profesores.service';

const describeConPostgres = process.env.TEST_DATABASE_URL ? describe : describe.skip;

describeConPostgres('Concurrencia de elementos en PostgreSQL', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let activos: ActivosApiService;
  let conciliacion: ConciliacionService;
  let inventarios: InventariosProfesoresService;

  beforeAll(async () => {
    const esquema = new URL(process.env.TEST_DATABASE_URL as string).searchParams.get('schema');
    if (!esquema?.startsWith('test_activos_')) throw new Error('Ejecute esta suite mediante npm run verify:activos-db-e2e.');
    prisma = new PrismaService({ datasourceUrl: process.env.TEST_DATABASE_URL });
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService).useValue(prisma).compile();
    app = modulo.createNestApplication();
    configureApp(app);
    await app.init();
    activos = modulo.get(ActivosApiService);
    conciliacion = modulo.get(ConciliacionService);
    inventarios = modulo.get(InventariosProfesoresService);
  });

  afterAll(async () => { await app.close(); });

  it('serializa dos inventarios oficiales del mismo profesor en versiones consecutivas', async () => {
    const profesor = await prisma.profesorResponsable.create({ data: { nombre: 'Profesora concurrente' } });
    const archivo = await prisma.archivoAlmacenado.create({ data: { tipo: 'IMPORTACION', nombreOriginal: 'fuente.xlsx',
      mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', extension: '.xlsx', tamanoBytes: 1,
      sha256: 'a'.repeat(64), rutaLogica: `pruebas/${randomUUID()}`, autorId: 'prueba' } });
    const entrada = { profesorResponsableId: profesor.id, referenciaArchivo: archivo.id,
      fechaFuente: new Date('2026-01-01'), actorId: 'prueba', filas: [{ numeroFila: 1, placa: 'INV-1', descripcionLiteral: 'Equipo' }] };
    const creados = await Promise.all([inventarios.registrar(entrada), inventarios.registrar(entrada)]);
    expect(creados.map((item) => item.version).sort((a, b) => a - b)).toEqual([1, 2]);
    const versiones = await prisma.inventarioProfesor.findMany({ where: { profesorResponsableId: profesor.id }, orderBy: { version: 'asc' }, include: { filas: true } });
    expect(versiones.map((item) => item.version)).toEqual([1, 2]);
    expect(versiones[0].vigenteHasta).not.toBeNull();
    expect(versiones[1].vigenteHasta).toBeNull();
    expect(versiones.map((item) => item.filas.length)).toEqual([1, 1]);
    expect(await prisma.auditoriaEvento.count({ where: { entidad: 'InventarioProfesor', entidadId: { in: versiones.map((item) => item.id) } } })).toBe(2);
  });

  it('bloquea dos elementos en orden estable aunque se pidan en orden inverso', async () => {
    const ubicacion = await prisma.ubicacion.create({ data: { nombre: 'Bloqueos múltiples', tipo: 'AULA' } });
    const altas = await Promise.all(['A', 'B'].map((nombre) => request(app.getHttpServer()).post('/api/v1/elementos')
      .send({ nombre, ubicacionId: ubicacion.id, actorId: 'prueba' })));
    expect(altas.map((r) => r.status)).toEqual([201, 201]);
    const ids = altas.map((r) => r.body.id as string);
    let llegadas = 0;
    let liberar!: () => void;
    const barrera = new Promise<void>((resolve) => { liberar = resolve; });
    const ejecutar = (orden: string[]) => prisma.$transaction(async (tx) => {
      if (++llegadas === 2) liberar();
      await barrera;
      await activos.bloquearConjunto(orden, tx);
      return activos.resumenPorIds(orden, tx);
    });
    const resultados = await Promise.all([ejecutar(ids), ejecutar([...ids].reverse())]);
    expect(resultados.map((elementos) => elementos.length)).toEqual([2, 2]);
  });

  it('acepta una sola de cinco altas simultáneas con la misma placa', async () => {
    const ubicacion = await prisma.ubicacion.create({ data: { nombre: 'Concurrencia placa', tipo: 'AULA' } });
    const placa = `CON${randomUUID().replaceAll('-', '').toUpperCase()}`;
    const respuestas = await Promise.all(Array.from({ length: 5 }, (_, i) =>
      request(app.getHttpServer()).post('/api/v1/elementos').send({
        nombre: `Alta ${i}`, placa, ubicacionId: ubicacion.id, actorId: 'prueba',
      })));
    expect(respuestas.filter((respuesta) => respuesta.status === 201)).toHaveLength(1);
    const conflictos = respuestas.filter((respuesta) => respuesta.status === 409);
    expect(conflictos).toHaveLength(4);
    expect(conflictos.every((respuesta) => respuesta.body.code === 'PLACA_DUPLICADA')).toBe(true);
    expect(await prisma.elemento.count({ where: { placaNormalizada: placa, vigenteHasta: null } })).toBe(1);
  });

  it('conserva una secuencia coherente de historia y auditoría con tres verificaciones simultáneas', async () => {
    const ubicacion = await prisma.ubicacion.create({ data: { nombre: 'Concurrencia verificación', tipo: 'AULA' } });
    const alta = await request(app.getHttpServer()).post('/api/v1/elementos')
      .send({ nombre: 'Elemento concurrencia', ubicacionId: ubicacion.id, actorId: 'prueba' }).expect(201);
    const id = alta.body.id as string;
    const estados = ['FUNCIONANDO', 'DANADO', 'EN_MANTENIMIENTO'];
    const respuestas = await Promise.all(estados.map((estadoOperativo) =>
      request(app.getHttpServer()).post(`/api/v1/elementos/${id}/verificaciones`).send({
        ubicacionObservadaId: ubicacion.id, estadoAdministrativo: 'VIGENTE', estadoOperativo,
        estadoObsolescencia: 'NO_DETERMINADA', estadoUbicacion: 'EN_UBICACION',
        estadoResponsabilidad: 'PENDIENTE', evidenciaIds: [], actorId: 'prueba',
      })));
    expect(respuestas.map((respuesta) => respuesta.status)).toEqual([201, 201, 201]);
    const ids = respuestas.map((respuesta) => respuesta.body.id as string);
    const [historia, auditoria, actual] = await Promise.all([
      prisma.estadoHistoricoElemento.findMany({ where: { elementoId: id, fuente: 'VERIFICACION' } }),
      prisma.auditoriaEvento.findMany({ where: { entidad: 'Elemento', entidadId: id, accion: 'VERIFY' } }),
      prisma.elemento.findUniqueOrThrow({ where: { id } }),
    ]);
    expect(historia).toHaveLength(3);
    expect(historia.map((evento) => evento.fuenteId).sort()).toEqual([...ids].sort());
    for (const [indice, idVerificacion] of ids.entries()) {
      expect(historia.find((evento) => evento.fuenteId === idVerificacion)?.estadoOperativo).toBe(estados[indice]);
    }
    expect(auditoria).toHaveLength(3);
    const historialHttp = await request(app.getHttpServer()).get(`/api/v1/elementos/${id}/historial`).expect(200);
    expect(historialHttp.body.filter((evento: { tipo: string }) => evento.tipo === 'VERIFICACION')).toHaveLength(3);
    const secuencias = historialHttp.body.map((evento: { secuencia: number }) => evento.secuencia);
    expect(secuencias).toEqual(Array.from({ length: secuencias.length }, (_, i) => secuencias.length - i));
    expect(new Set(secuencias).size).toBe(secuencias.length);
    const transiciones = auditoria.sort((a, b) => a.creadoEn.getTime() - b.creadoEn.getTime()).map((evento) => ({
      antes: (evento.valoresAntes as { estadoOperativo: string }).estadoOperativo,
      despues: (evento.valoresDespues as { estadoOperativo: string }).estadoOperativo,
      verificacionId: (evento.valoresDespues as { verificacionId: string }).verificacionId,
    }));
    expect(transiciones.map((evento) => evento.verificacionId).sort()).toEqual([...ids].sort());
    let estado = 'NO_VERIFICADO';
    const restantes = [...transiciones];
    while (restantes.length > 0) {
      const indice = restantes.findIndex((evento) => evento.antes === estado);
      if (indice < 0) break;
      estado = restantes.splice(indice, 1)[0].despues;
    }
    expect({ pendientes: restantes, estadoFinal: estado }).toEqual({ pendientes: [], estadoFinal: actual.estadoOperativo });
    for (let i = 1; i < transiciones.length; i++) {
      expect(transiciones[i].antes).toBe(transiciones[i - 1].despues);
      expect(auditoria[i].creadoEn.getTime()).toBeGreaterThan(auditoria[i - 1].creadoEn.getTime());
    }
    expect(historialHttp.body
      .filter((evento: { tipo: string }) => evento.tipo === 'VERIFICACION')
      .map((evento: { id: string }) => evento.id)).toEqual(transiciones.map((evento) => evento.verificacionId).reverse());
  });

  it('ordena por registro un mantenimiento con fecha efectiva antigua', async () => {
    const ubicacion = await prisma.ubicacion.create({ data: { nombre: 'Historia ordenada', tipo: 'AULA' } });
    const alta = await request(app.getHttpServer()).post('/api/v1/elementos')
      .send({ nombre: 'Historia ordenada', ubicacionId: ubicacion.id, actorId: 'prueba' }).expect(201);
    const id = alta.body.id as string;
    await request(app.getHttpServer()).post(`/api/v1/elementos/${id}/observaciones`)
      .send({ texto: 'Primero', actorId: 'prueba' }).expect(201);
    await request(app.getHttpServer()).post(`/api/v1/elementos/${id}/mantenimientos`)
      .send({ tipo: 'PREVENTIVO', descripcion: 'Registrado después', responsable: 'Prueba',
        realizadoEn: '2000-01-01T00:00:00.000Z', actorId: 'prueba' }).expect(201);
    const historia = await request(app.getHttpServer()).get(`/api/v1/elementos/${id}/historial`).expect(200);
    expect(historia.body[0]).toMatchObject({ tipo: 'MANTENIMIENTO', registradoEn: '2000-01-01T00:00:00.000Z', fechaRegistro: expect.any(String) });
    expect(historia.body[1]).toMatchObject({ tipo: 'OBSERVACION', texto: 'Primero' });
    expect(historia.body[0].secuencia).toBe(historia.body[1].secuencia + 1);
  });

  it('serializa observaciones y verificación concurrentes sin perder secuencias', async () => {
    const ubicacion = await prisma.ubicacion.create({ data: { nombre: 'Historia concurrente', tipo: 'AULA' } });
    const alta = await request(app.getHttpServer()).post('/api/v1/elementos')
      .send({ nombre: 'Historia concurrente', ubicacionId: ubicacion.id, actorId: 'prueba' }).expect(201);
    const id = alta.body.id as string;
    const operaciones = [
      request(app.getHttpServer()).post(`/api/v1/elementos/${id}/observaciones`).send({ texto: 'Uno', actorId: 'prueba' }),
      request(app.getHttpServer()).post(`/api/v1/elementos/${id}/observaciones`).send({ texto: 'Dos', actorId: 'prueba' }),
      request(app.getHttpServer()).post(`/api/v1/elementos/${id}/verificaciones`).send({ ubicacionObservadaId: ubicacion.id,
        estadoAdministrativo: 'VIGENTE', estadoOperativo: 'FUNCIONANDO', estadoObsolescencia: 'NO_DETERMINADA',
        estadoUbicacion: 'EN_UBICACION', estadoResponsabilidad: 'PENDIENTE', evidenciaIds: [], actorId: 'prueba' }),
    ];
    const respuestas = await Promise.all(operaciones);
    expect(respuestas.map((r) => r.status)).toEqual([201, 201, 201]);
    const historia = await request(app.getHttpServer()).get(`/api/v1/elementos/${id}/historial`).expect(200);
    const secuencias = historia.body.map((evento: { secuencia: number }) => evento.secuencia);
    expect(secuencias).toEqual(Array.from({ length: secuencias.length }, (_, i) => secuencias.length - i));
    expect(historia.body.filter((evento: { tipo: string }) => evento.tipo === 'OBSERVACION')).toHaveLength(2);
  });

  it.each(['edicion', 'baja', 'movimiento', 'mantenimiento'])('serializa verificación con %s', async (operacion) => {
    const ubicacion = await prisma.ubicacion.create({ data: { nombre: `Cruce ${operacion}`, tipo: 'AULA' } });
    const alta = await request(app.getHttpServer()).post('/api/v1/elementos')
      .send({ nombre: `Cruce ${operacion}`, ubicacionId: ubicacion.id, actorId: 'prueba' }).expect(201);
    const id = alta.body.id as string;
    const verificar = request(app.getHttpServer()).post(`/api/v1/elementos/${id}/verificaciones`).send({
      ubicacionObservadaId: ubicacion.id, estadoAdministrativo: 'VIGENTE', estadoOperativo: 'DANADO',
      estadoObsolescencia: 'NO_DETERMINADA', estadoUbicacion: 'EN_UBICACION',
      estadoResponsabilidad: 'PENDIENTE', evidenciaIds: [], actorId: 'prueba',
    });
    const cambio = operacion === 'edicion'
      ? request(app.getHttpServer()).patch(`/api/v1/elementos/${id}`).send({ estadoOperativo: 'FUNCIONANDO', actorId: 'prueba' }).then((r) => { expect(r.status).toBe(200); })
      : operacion === 'mantenimiento'
        ? request(app.getHttpServer()).post(`/api/v1/elementos/${id}/mantenimientos`).send({
          tipo: 'CORRECTIVO', descripcion: 'Prueba', responsable: 'Técnico', realizadoEn: '2026-01-01T00:00:00Z',
          estadoOperativoResultante: 'FUNCIONANDO', evidenciaIds: [], actorId: 'prueba',
        }).then((r) => { expect(r.status).toBe(201); })
      : operacion === 'baja'
        ? activos.cambiarVigencia(id, false, 'baja-cruce', 'prueba')
        : activos.cambiarEstadoUbicacion({ elementoId: id, estadoDestino: EstadoUbicacion.EN_TRANSITO, fuenteId: 'mov-cruce', actorId: 'prueba' });
    const [respuesta] = await Promise.all([verificar, cambio]);
    expect(respuesta.status).toBe(201);
    const [actual, historia, audit] = await Promise.all([
      prisma.elemento.findUniqueOrThrow({ where: { id } }),
      prisma.estadoHistoricoElemento.findMany({ where: { elementoId: id } }),
      prisma.auditoriaEvento.findFirstOrThrow({ where: { entidadId: id, accion: 'VERIFY' } }),
    ]);
    const verificada = historia.find((evento) => evento.fuente === 'VERIFICACION');
    expect(verificada).toBeDefined();
    if (operacion === 'edicion' || operacion === 'mantenimiento') {
      expect((audit.valoresAntes as { estadoOperativo: string }).estadoOperativo)
        .toBe(actual.estadoOperativo === 'DANADO' ? 'FUNCIONANDO' : 'NO_VERIFICADO');
    } else if (operacion === 'baja') {
      const baja = historia.find((evento) => evento.fuente === 'BAJA');
      expect(actual.estadoAdministrativo).toBe('DADO_DE_BAJA');
      expect([['VIGENTE', 'DANADO'], ['DADO_DE_BAJA', 'NO_VERIFICADO']])
        .toContainEqual([verificada?.estadoAdministrativo, baja?.estadoOperativo]);
    } else {
      const movimiento = historia.find((evento) => evento.fuente === 'MOVIMIENTO_INTERNO');
      expect(actual.estadoUbicacion).toBe('EN_TRANSITO');
      expect([['EN_UBICACION', 'DANADO'], ['EN_TRANSITO', 'NO_VERIFICADO']])
        .toContainEqual([verificada?.estadoUbicacion, movimiento?.estadoOperativo]);
    }
  });

  it('reconcilia simultáneamente el mismo elemento sin duplicar asignaciones ni alertas', async () => {
    const ubicacion = await prisma.ubicacion.create({ data: { nombre: 'Conciliación concurrente', tipo: 'AULA' } });
    const alta = await request(app.getHttpServer()).post('/api/v1/elementos')
      .send({ nombre: 'Conciliación concurrente', placa: `A${randomUUID()}`, ubicacionId: ubicacion.id, actorId: 'prueba' }).expect(201);
    const id = alta.body.id as string;
    await Promise.all([conciliacion.conciliar(id, 'prueba'), conciliacion.conciliar(id, 'prueba')]);
    expect(await prisma.asignacionResponsable.count({ where: { elementoId: id, vigenteHasta: null } })).toBe(1);
    expect(await prisma.asignacionResponsable.count({ where: { elementoId: id } })).toBe(1);
    expect(await prisma.alertaCondicion.count({ where: { recursoId: id, estado: 'ABIERTA' } })).toBe(1);
    await request(app.getHttpServer()).get(`/api/v1/conciliacion/conflictos/${id}`).expect(200).expect(({ body }) => {
      expect(body.alertas).toEqual([expect.objectContaining({ tipo: 'RESPONSABLE_SIN_COINCIDENCIAS', estado: 'ABIERTA' })]);
      expect(body.ultimaDecision.valoresDespues.reglaAplicada).toBeDefined();
      expect(body.candidatos).toEqual([]);
    });
  });

  it('reconcilia inventario e individuo al mismo tiempo sin duplicar asignación', async () => {
    const ubicacion = await prisma.ubicacion.create({ data: { nombre: 'Inventario concurrente', tipo: 'AULA' } });
    const placa = `B${randomUUID().replaceAll('-', '').toUpperCase()}`;
    const alta = await request(app.getHttpServer()).post('/api/v1/elementos')
      .send({ nombre: 'Inventario concurrente', placa, ubicacionId: ubicacion.id, actorId: 'prueba' }).expect(201);
    const id = alta.body.id as string;
    const profesor = await prisma.profesorResponsable.create({ data: { nombre: 'Profesor prueba' } });
    const inventario = await prisma.inventarioProfesor.create({ data: {
      profesorResponsableId: profesor.id, version: 1, referenciaArchivo: 'prueba', fechaFuente: new Date('2026-01-01'), autorId: 'prueba',
    } });
    await prisma.filaInventarioProfesor.create({ data: {
      inventarioProfesorId: inventario.id, numeroFila: 1, placa, placaNormalizada: placa, descripcionLiteral: 'Elemento prueba',
    } });
    await request(app.getHttpServer()).get(`/api/v1/inventarios-profesores/buscar-placa/${placa}`).expect(200)
      .expect(({ body }) => expect(body).toEqual([expect.objectContaining({
        inventarioProfesorId: inventario.id,
        inventarioProfesor: expect.objectContaining({ version: 1, profesorResponsable: { id: profesor.id, nombre: profesor.nombre } }),
      })]));
    await Promise.all([conciliacion.conciliar(id, 'prueba'), conciliacion.conciliarInventario(inventario.id, 'prueba')]);
    expect(await prisma.asignacionResponsable.count({ where: { elementoId: id } })).toBe(1);
    expect(await prisma.asignacionResponsable.findFirst({ where: { elementoId: id, vigenteHasta: null } }))
      .toMatchObject({ profesorResponsableId: profesor.id, estado: 'CONFIRMADO' });
    expect(await prisma.alertaCondicion.count({ where: { recursoId: id, estado: 'ABIERTA' } })).toBe(0);
  });

  it('conserva las reglas al conciliar un inventario mixto y un elemento sin placa', async () => {
    const ubicacion = await prisma.ubicacion.create({ data: { nombre: 'Inventario mixto', tipo: 'AULA' } });
    const [p1, p2] = await Promise.all(['Primero', 'Segundo'].map((nombre) => prisma.profesorResponsable.create({ data: { nombre } })));
    const placas = ['U', 'R', 'D', 'T', 'P'].map((prefijo) => `${prefijo}${randomUUID().replaceAll('-', '').toUpperCase()}`);
    const [unico, retirado, doble, transferido, posterior, sinPlaca] = await Promise.all([...placas, null].map((placa, indice) =>
      prisma.elemento.create({ data: { nombre: `Mixto ${indice}`, placa, placaNormalizada: placa, ubicacionActualId: ubicacion.id,
        vigenteDesde: new Date('2019-01-01'), estadoAdministrativo: 'VIGENTE', estadoOperativo: 'NO_VERIFICADO',
        estadoObsolescencia: 'NO_DETERMINADA', estadoUbicacion: 'EN_UBICACION', estadoResponsabilidad: 'PENDIENTE' } })));
    const anterior = await prisma.inventarioProfesor.create({ data: { profesorResponsableId: p1.id, version: 1,
      referenciaArchivo: 'anterior', fechaFuente: new Date('2020-01-01'), fechaCarga: new Date('2020-01-01'),
      vigenteHasta: new Date('2021-01-01'), autorId: 'prueba' } });
    const actual = await prisma.inventarioProfesor.create({ data: { profesorResponsableId: p1.id, version: 2,
      referenciaArchivo: 'actual', fechaFuente: new Date('2021-01-01'), fechaCarga: new Date('2021-01-01'), autorId: 'prueba' } });
    const otro = await prisma.inventarioProfesor.create({ data: { profesorResponsableId: p2.id, version: 1,
      referenciaArchivo: 'otro', fechaFuente: new Date('2021-01-01'), fechaCarga: new Date('2021-01-01'), autorId: 'prueba' } });
    await prisma.filaInventarioProfesor.createMany({ data: [
      { inventarioProfesorId: anterior.id, numeroFila: 1, placa: placas[1], placaNormalizada: placas[1], descripcionLiteral: 'Retirado' },
      ...[0, 2, 3, 4].map((indice, n) => ({ inventarioProfesorId: actual.id, numeroFila: n + 1,
        placa: placas[indice], placaNormalizada: placas[indice], descripcionLiteral: `Actual ${indice}` })),
      { inventarioProfesorId: otro.id, numeroFila: 1, placa: placas[2], placaNormalizada: placas[2], descripcionLiteral: 'Duplicado' },
    ] });
    const traspaso = await prisma.traspasoResponsabilidad.create({ data: { profesorEntregaId: p1.id, profesorRecibeId: p2.id,
      estado: 'APLICADO', fechaEfectivaFirmada: new Date('2022-01-01'), actorId: 'prueba' } });
    await prisma.asignacionResponsable.create({ data: { elementoId: transferido.id, profesorResponsableId: p2.id,
      estado: 'CONFIRMADO', fuente: 'TRASPASO', fuenteId: traspaso.id, actorId: 'prueba', vigenteDesde: new Date('2022-01-01') } });
    const traspasoAnterior = await prisma.traspasoResponsabilidad.create({ data: { profesorEntregaId: p1.id, profesorRecibeId: p2.id,
      estado: 'APLICADO', fechaEfectivaFirmada: new Date('2020-01-01'), actorId: 'prueba' } });
    await prisma.asignacionResponsable.create({ data: { elementoId: posterior.id, profesorResponsableId: p2.id,
      estado: 'CONFIRMADO', fuente: 'TRASPASO', fuenteId: traspasoAnterior.id, actorId: 'prueba', vigenteDesde: new Date('2020-01-01') } });
    const lote = await conciliacion.conciliarInventario(actual.id, 'prueba');
    const reglas = new Map(lote.resultados.map((resultado) => [resultado.elementoId, resultado.reglaAplicada]));
    expect(reglas.get(unico.id)).toBe('COINCIDENCIA_UNICA');
    expect(reglas.get(retirado.id)).toBe('SIN_COINCIDENCIAS');
    expect(reglas.get(doble.id)).toBe('COINCIDENCIAS_MULTIPLES');
    expect(reglas.get(transferido.id)).toBe('TRASPASO_FIRMADO_POSTERIOR');
    expect(reglas.get(posterior.id)).toBe('CONFLICTO_TEMPORAL_PENDIENTE');
    expect(await conciliacion.conciliar(sinPlaca.id, 'prueba')).toMatchObject({ reglaAplicada: 'SIN_PLACA', estado: 'SIN_FUNCIONARIO' });
    const asignacionesAntes = await prisma.asignacionResponsable.count({ where: { elementoId: { in: [unico.id, retirado.id, doble.id, transferido.id, posterior.id] } } });
    const alertasAntes = await prisma.alertaCondicion.count({ where: { recursoId: { in: [retirado.id, doble.id, posterior.id] }, estado: 'ABIERTA' } });
    expect(alertasAntes).toBe(3);
    const auditorias = await prisma.auditoriaEvento.findMany({ where: { entidad: 'Conciliacion', entidadId: { in: [unico.id, retirado.id, doble.id, transferido.id, posterior.id] } } });
    expect(auditorias).toHaveLength(5);
    expect(auditorias.every((evento) => 'reglaAplicada' in (evento.valoresDespues as object) && 'candidatos' in (evento.valoresDespues as object))).toBe(true);
    const repetido = await conciliacion.conciliarInventario(actual.id, 'prueba');
    expect(repetido.resultados.every((resultado) => resultado.modificado === false)).toBe(true);
    expect(await prisma.asignacionResponsable.count({ where: { elementoId: { in: [unico.id, retirado.id, doble.id, transferido.id, posterior.id] } } })).toBe(asignacionesAntes);
    expect(await prisma.alertaCondicion.count({ where: { recursoId: { in: [retirado.id, doble.id, posterior.id] }, estado: 'ABIERTA' } })).toBe(alertasAntes);

    // Verificacin de la vista agrupada por profesor (RF-021) contra PostgreSQL real
    const vistaAgrupadaP1 = await request(app.getHttpServer())
      .get('/api/v1/profesores-responsables/' + p1.id + '/elementos?agrupado=true')
      .expect(200);

    expect(vistaAgrupadaP1.body).toMatchObject({
      profesorId: p1.id,
      nombreProfesor: 'Primero',
      totales: expect.objectContaining({
        confirmados: expect.any(Number),
        pendientes: expect.any(Number),
        inconsistencias: expect.any(Number),
        bajas: expect.any(Number),
      }),
    });
    expect(vistaAgrupadaP1.body.confirmados).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: unico.id, placa: placas[0] })]),
    );
    expect(vistaAgrupadaP1.body.inconsistencias).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: doble.id, placa: placas[2] })]),
    );
  });
});
