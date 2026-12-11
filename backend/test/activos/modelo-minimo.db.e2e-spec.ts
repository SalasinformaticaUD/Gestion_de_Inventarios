import { randomUUID } from 'node:crypto';
import {
  EstadoAdministrativo,
  EstadoObsolescencia,
  EstadoOperativo,
  EstadoResponsabilidad,
  EstadoUbicacion,
  PrismaClient,
  TipoUbicacion,
} from '@prisma/client';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const describeConPostgres = testDatabaseUrl === undefined ? describe.skip : describe;

describeConPostgres('Modelo mínimo de activos en PostgreSQL', () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    prisma = new PrismaClient({ datasourceUrl: testDatabaseUrl });
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  async function crearUbicacion(nombre: string) {
    return prisma.ubicacion.create({ data: { nombre: `${nombre}-${randomUUID()}`, tipo: TipoUbicacion.AULA } });
  }

  async function crearElemento(ubicacionId: string, placaNormalizada: string | null = null) {
    return prisma.elemento.create({
      data: {
        nombre: `Elemento ${randomUUID()}`,
        placa: placaNormalizada,
        placaNormalizada,
        ubicacionActualId: ubicacionId,
        estadoAdministrativo: EstadoAdministrativo.VIGENTE,
        estadoOperativo: EstadoOperativo.NO_VERIFICADO,
        estadoObsolescencia: EstadoObsolescencia.NO_DETERMINADA,
        estadoUbicacion: EstadoUbicacion.EN_UBICACION,
        estadoResponsabilidad: EstadoResponsabilidad.PENDIENTE,
      },
    });
  }

  it('impide placas normalizadas repetidas entre elementos vigentes', async () => {
    const ubicacion = await crearUbicacion('Placas');
    const placa = `DB${randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase()}`;
    await crearElemento(ubicacion.id, placa);
    await expect(crearElemento(ubicacion.id, placa)).rejects.toBeDefined();
  });

  it('permite reutilizar una placa únicamente cuando terminó la vigencia anterior', async () => {
    const ubicacion = await crearUbicacion('Vigencia');
    const placa = `DB${randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase()}`;
    const anterior = await crearElemento(ubicacion.id, placa);
    const cierreValido = new Date(anterior.vigenteDesde.getTime() + 1_000);
    await prisma.elemento.update({ where: { id: anterior.id }, data: { vigenteHasta: cierreValido } });
    await expect(crearElemento(ubicacion.id, placa)).resolves.toMatchObject({ placaNormalizada: placa });
  });

  it('rechaza intervalos temporales cuyo cierre no sea posterior al inicio', async () => {
    const instante = new Date('2026-10-26T12:00:00.000Z');
    await expect(prisma.ubicacion.create({
      data: { nombre: `Intervalo-${randomUUID()}`, tipo: TipoUbicacion.AULA, vigenteDesde: instante, vigenteHasta: instante },
    })).rejects.toBeDefined();
  });

  it('rechaza asignaciones de ubicación y responsabilidad solapadas', async () => {
    const [origen, destino] = await Promise.all([crearUbicacion('Origen'), crearUbicacion('Destino')]);
    const elemento = await crearElemento(origen.id);
    const profesor = await prisma.profesorResponsable.create({ data: { nombre: `Profesor ${randomUUID()}` } });
    const desde = new Date('2026-01-01T00:00:00.000Z');
    const hasta = new Date('2026-12-31T00:00:00.000Z');
    await prisma.asignacionUbicacion.create({ data: { elementoId: elemento.id, ubicacionId: origen.id, fuente: 'PRUEBA', fuenteId: randomUUID(), actorId: 'prueba', vigenteDesde: desde, vigenteHasta: hasta } });
    await expect(prisma.asignacionUbicacion.create({ data: { elementoId: elemento.id, ubicacionId: destino.id, fuente: 'PRUEBA', fuenteId: randomUUID(), actorId: 'prueba', vigenteDesde: new Date('2026-06-01T00:00:00.000Z'), vigenteHasta: null } })).rejects.toBeDefined();
    await prisma.asignacionResponsable.create({ data: { elementoId: elemento.id, profesorResponsableId: profesor.id, estado: EstadoResponsabilidad.CONFIRMADO, fuente: 'PRUEBA', fuenteId: randomUUID(), actorId: 'prueba', vigenteDesde: desde, vigenteHasta: hasta } });
    await expect(prisma.asignacionResponsable.create({ data: { elementoId: elemento.id, profesorResponsableId: profesor.id, estado: EstadoResponsabilidad.CONFIRMADO, fuente: 'PRUEBA', fuenteId: randomUUID(), actorId: 'prueba', vigenteDesde: new Date('2026-06-01T00:00:00.000Z'), vigenteHasta: null } })).rejects.toBeDefined();
  });

  it('impide eliminar historia e impide modificar filas oficiales', async () => {
    const ubicacion = await crearUbicacion('Historia');
    const elemento = await crearElemento(ubicacion.id);
    const observacion = await prisma.observacion.create({ data: { elementoId: elemento.id, texto: 'Registro histórico', actorId: 'prueba' } });
    await expect(prisma.observacion.delete({ where: { id: observacion.id } })).rejects.toBeDefined();

    const profesor = await prisma.profesorResponsable.create({ data: { nombre: `Profesor ${randomUUID()}` } });
    const inventario = await prisma.inventarioProfesor.create({ data: { profesorResponsableId: profesor.id, version: 1, referenciaArchivo: 'prueba.xlsx', fechaFuente: new Date('2026-10-01T00:00:00.000Z'), autorId: 'prueba' } });
    const fila = await prisma.filaInventarioProfesor.create({ data: { inventarioProfesorId: inventario.id, numeroFila: 1, descripcionLiteral: 'Original' } });
    await expect(prisma.filaInventarioProfesor.update({ where: { id: fila.id }, data: { descripcionLiteral: 'Alterada' } })).rejects.toBeDefined();
    await expect(prisma.filaInventarioProfesor.delete({ where: { id: fila.id } })).rejects.toBeDefined();
  });
});
