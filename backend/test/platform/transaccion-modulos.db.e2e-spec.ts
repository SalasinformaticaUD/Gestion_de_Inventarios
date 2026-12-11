import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../src/app.module';
import { ElementosService } from '../../src/modules/activos/elementos/elementos.service';
import { MovimientosInternosService } from '../../src/modules/modulos-paralelos/movimientos-internos.service';
import { PrismaService } from '../../src/prisma/prisma.service';

const describeConPostgres = process.env.TEST_DATABASE_URL ? describe : describe.skip;

describeConPostgres('Transacción entre módulos en PostgreSQL', () => {
  let module: TestingModule;
  let prisma: PrismaService;

  beforeAll(async () => {
    module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    await module.init();
    prisma = module.get(PrismaService);
  });

  afterAll(async () => { await module.close(); });

  it('crea y confirma un movimiento usando ActivosApi en la misma transacción', async () => {
    const origen = await prisma.ubicacion.create({ data: { nombre: 'Origen plataforma', tipo: 'AULA' } });
    const destino = await prisma.ubicacion.create({ data: { nombre: 'Destino plataforma', tipo: 'AULA' } });
    const elemento = await module.get(ElementosService).crear({ nombre: 'Elemento transaccional', ubicacionId: origen.id, actorId: 'prueba-plataforma' });
    const movimientos = module.get(MovimientosInternosService);
    const movimiento = await movimientos.crear({ destinoId: destino.id, actorId: 'prueba-plataforma', elementos: [{ elementoId: elemento.id, origenId: origen.id }] });
    expect((await prisma.elemento.findUniqueOrThrow({ where: { id: elemento.id } })).estadoUbicacion).toBe('EN_TRANSITO');
    await movimientos.confirmar(movimiento.id, { detalleId: movimiento.detalles[0].id, actorId: 'prueba-plataforma', recibido: true });
    expect(await prisma.elemento.findUniqueOrThrow({ where: { id: elemento.id } })).toMatchObject({ ubicacionActualId: destino.id, estadoUbicacion: 'EN_UBICACION' });
    expect((await prisma.movimientoInterno.findUniqueOrThrow({ where: { id: movimiento.id } })).estado).toBe('CERRADO');
  });
});
