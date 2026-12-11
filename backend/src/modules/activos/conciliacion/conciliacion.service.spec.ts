import { PrismaService } from '../../../prisma/prisma.service';
import type { AuditService } from '../../../platform/audit/audit.service';
import type { AlertasService } from '../../../platform/alertas/alertas.service';
import { ConciliacionService } from './conciliacion.service';
import { EstadoResponsabilidad } from '../domain/estados';
import { Prisma } from '@prisma/client';

function escenario(cantidad: number, fuenteActual?: string) {
  let actual: null | {
    id: string; estado: string; profesorResponsableId: string | null;
    fuente: string; fuenteId: string; vigenteDesde: Date;
  } = fuenteActual ? {
    id: 'asignacion-previa', estado: 'CONFIRMADO', profesorResponsableId: 'profesor-previo',
    fuente: fuenteActual, fuenteId: 'traspaso-1', vigenteDesde: new Date('2026-10-01'),
  } : null;
  const filas = Array.from({ length: cantidad }, (_, indice) => ({
    id: `fila-${indice + 1}`, inventarioProfesorId: `inventario-${indice + 1}`,
    inventarioProfesor: { profesorResponsableId: `profesor-${indice + 1}`, fechaFuente: new Date('2026-09-01') },
  }));
  const tx = {
    $queryRaw: jest.fn().mockResolvedValueOnce([{ id: 'elemento-1' }]).mockResolvedValue(filas.map((fila) => ({
      id: fila.id, inventarioProfesorId: fila.inventarioProfesorId,
      profesorResponsableId: fila.inventarioProfesor.profesorResponsableId,
      fechaFuente: fila.inventarioProfesor.fechaFuente,
    }))),
    elemento: {
      findUnique: jest.fn().mockImplementation(async () => ({
        id: 'elemento-1', placaNormalizada: 'AB123', vigenteHasta: null,
        estadoAdministrativo: 'VIGENTE', estadoOperativo: 'NO_VERIFICADO',
        estadoObsolescencia: 'NO_DETERMINADA', estadoUbicacion: 'EN_UBICACION',
        estadoResponsabilidad: actual?.estado ?? 'PENDIENTE',
        asignacionesResponsable: actual ? [actual] : [],
      })),
      update: jest.fn().mockResolvedValue({}),
    },
    traspasoResponsabilidad: { findUnique: jest.fn().mockResolvedValue({ fechaEfectivaFirmada: new Date('2026-10-01') }) },
    asignacionResponsable: {
      update: jest.fn().mockResolvedValue({}),
      create: jest.fn().mockImplementation(async ({ data }) => {
        actual = { id: 'asignacion-nueva', ...data };
        return actual;
      }),
    },
  };
  const prisma = {
    $transaction: async (operacion: (cliente: typeof tx) => Promise<unknown>) => operacion(tx),
  } as unknown as PrismaService;
  const audit = { registrar: jest.fn() };
  const sincronizarConciliacion = jest.fn();
  const alertas = { sincronizarConciliacion } as unknown as AlertasService;
  return { service: new ConciliacionService(prisma, audit as unknown as AuditService, alertas), tx, audit, sincronizarConciliacion };
}

describe('ConciliacionService', () => {
  it('filtra alertas antes de contar y paginar; usa fuente vigente y una alerta determinista', async () => {
    const fecha = new Date('2026-10-01');
    const alerta = { id: 'a2', recursoId: 'e1', tipo: 'CONFLICTO_TEMPORAL', severidad: 'ALTA', estado: 'ABIERTA', creadaEn: fecha };
    const findManyElementos = jest.fn().mockResolvedValue([{ id: 'e1', placa: 'P1', estadoResponsabilidad: 'PENDIENTE' }]);
    const contarElementos = jest.fn().mockResolvedValue(1);
    const buscarAlertas = jest.fn().mockResolvedValueOnce([{ recursoId: 'e1' }])
      .mockResolvedValueOnce([{ ...alerta, id: 'a1', severidad: 'MEDIA' }, alerta]);
    const transaccion = jest.fn(async (operacion: (tx: unknown) => Promise<unknown>, _opciones?: unknown) => operacion({
      elemento: { findMany: findManyElementos, count: contarElementos },
      alertaCondicion: { findMany: buscarAlertas },
    }));
    const prisma = {
      $transaction: transaccion,
    } as unknown as PrismaService;
    const resultado = await new ConciliacionService(prisma, {} as AuditService, {} as AlertasService)
      .pendientes(1, 25, { origen: 'CONCILIACION', severidad: 'ALTA', estadoRevision: 'ABIERTA' });
    expect(resultado.total).toBe(1);
    expect(resultado.items[0].alertas[0].id).toBe('a2');
    const where = contarElementos.mock.calls[0][0]?.where;
    expect(findManyElementos.mock.calls[0][0]?.where).toEqual(where);
    expect(transaccion.mock.calls[0][1]).toEqual({ isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
    expect(where).toEqual({ AND: expect.arrayContaining([
      { asignacionesResponsable: { some: { fuente: 'CONCILIACION', vigenteHasta: null } } },
      { id: { in: ['e1'] } },
    ]) });
  });
  it('incluye las fechas, severidad y estado de las alertas del conflicto', async () => {
    const fecha = new Date('2026-01-01');
    const alerta = { tipo: 'CONFLICTO_TEMPORAL', severidad: 'ALTA', estado: 'ABIERTA', creadaEn: fecha, actualizadaEn: fecha, resueltaEn: null };
    const prisma = { elemento: { findUnique: jest.fn().mockResolvedValue({ id: 'e1', placaNormalizada: null }) },
      auditoriaEvento: { findFirst: jest.fn().mockResolvedValue(null) },
      alertaCondicion: { findMany: jest.fn().mockResolvedValue([alerta]) } } as unknown as PrismaService;
    await expect(new ConciliacionService(prisma, {} as AuditService, {} as AlertasService).conflicto('e1'))
      .resolves.toMatchObject({ candidatos: [], alertas: [alerta] });
  });
  it('reintenta una serialización PostgreSQL y devuelve el resultado', async () => {
    const error = new Prisma.PrismaClientKnownRequestError('serialización', { code: 'P2010', clientVersion: 'test', meta: { code: '40001' } });
    const transaction = jest.fn().mockRejectedValueOnce(error).mockResolvedValueOnce({ reglaAplicada: 'SIN_COINCIDENCIAS' });
    const servicio = new ConciliacionService({ $transaction: transaction } as unknown as PrismaService, {} as AuditService, {} as AlertasService);
    await expect(servicio.conciliar('e1', 'actor')).resolves.toMatchObject({ reglaAplicada: 'SIN_COINCIDENCIAS' });
    expect(transaction).toHaveBeenCalledTimes(2);
  });
  it('limita a tres intentos los conflictos de serialización', async () => {
    const error = new Prisma.PrismaClientKnownRequestError('conflicto', { code: 'P2034', clientVersion: 'test' });
    const transaction = jest.fn().mockRejectedValue(error);
    const servicio = new ConciliacionService({ $transaction: transaction } as unknown as PrismaService, {} as AuditService, {} as AlertasService);
    await expect(servicio.conciliar('e1', 'actor')).rejects.toBe(error);
    expect(transaction).toHaveBeenCalledTimes(3);
  });
  it('reconcilia solo las placas de la versión nueva y la inmediatamente anterior', async () => {
    const buscarFilas = jest.fn().mockResolvedValue([
      { placaNormalizada: 'AB123' }, { placaNormalizada: 'CD456' },
    ]);
    const prisma = {
      inventarioProfesor: { findUnique: jest.fn().mockResolvedValue({
        id: 'inventario-2', profesorResponsableId: 'profesor-1', version: 2, vigenteHasta: null,
      }), findFirst: jest.fn().mockResolvedValue({ id: 'inventario-1' }) },
      filaInventarioProfesor: { findMany: buscarFilas },
      elemento: { findMany: jest.fn().mockResolvedValue([
        { id: 'elemento-1' }, { id: 'elemento-2' },
      ]) },
    } as unknown as PrismaService;
    const service = new ConciliacionService(prisma, { registrar: jest.fn() } as unknown as AuditService,
      { sincronizarConciliacion: jest.fn() } as unknown as AlertasService);
    const conciliar = jest.spyOn(service, 'conciliar').mockResolvedValue({
      elementoId: 'elemento-1', estado: EstadoResponsabilidad.PENDIENTE,
      candidatoConfirmado: null, candidatos: [], regla: 'SIN_COINCIDENCIAS',
      profesorResponsableId: null, reglaAplicada: 'SIN_COINCIDENCIAS', modificado: true,
    });

    const resultado = await service.conciliarInventario('inventario-2', 'usuario-1');

    expect(resultado.procesados).toBe(2);
    expect(conciliar).toHaveBeenCalledTimes(2);
    expect(buscarFilas).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        inventarioProfesorId: { in: ['inventario-2', 'inventario-1'] },
      }),
    }));
  });

  it('confirma una coincidencia y no duplica asignaciones al reejecutar', async () => {
    const { service, tx } = escenario(1);

    const primera = await service.conciliar('elemento-1', 'usuario-1');
    const segunda = await service.conciliar('elemento-1', 'usuario-1');

    expect(primera).toMatchObject({
      estado: 'CONFIRMADO', profesorResponsableId: 'profesor-1', modificado: true,
    });
    expect(segunda.modificado).toBe(false);
    expect(tx.asignacionResponsable.create).toHaveBeenCalledTimes(1);
    expect(tx.elemento.update).toHaveBeenCalledTimes(1);
  });

  it.each([
    [0, 'PENDIENTE', null, 'SIN_COINCIDENCIAS'],
    [2, 'INCONSISTENCIA', null, 'COINCIDENCIAS_MULTIPLES'],
  ])('con %i coincidencias registra %s sin elegir profesor', async (cantidad, estado, profesor, regla) => {
    const { service, tx, sincronizarConciliacion } = escenario(cantidad);
    const resultado = await service.conciliar('elemento-1', 'usuario-1');

    expect(resultado).toMatchObject({ estado, profesorResponsableId: profesor, reglaAplicada: regla });
    expect(tx.asignacionResponsable.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ profesorResponsableId: null, estado }),
    }));
    expect(sincronizarConciliacion).toHaveBeenCalledWith('elemento-1',
      cantidad === 0 ? 'RESPONSABLE_SIN_COINCIDENCIAS' : 'RESPONSABLE_MULTIPLE',
      'GLOBAL', expect.objectContaining({ reglaAplicada: regla }), 'usuario-1', tx);
  });

  it('conserva un traspaso firmado posterior y registra la regla con candidatos', async () => {
    const { service, tx, audit } = escenario(1, 'TRASPASO');
    const resultado = await service.conciliar('elemento-1', 'usuario-1');

    expect(resultado).toMatchObject({
      reglaAplicada: 'TRASPASO_FIRMADO_POSTERIOR', profesorResponsableId: 'profesor-previo',
      modificado: false,
    });
    expect(tx.asignacionResponsable.create).not.toHaveBeenCalled();
    expect(audit.registrar).toHaveBeenCalledWith(expect.objectContaining({
      entidad: 'Conciliacion', valoresDespues: expect.objectContaining({
        reglaAplicada: 'TRASPASO_FIRMADO_POSTERIOR', candidatos: [expect.objectContaining({ filaId: 'fila-1' })],
      }),
    }), tx);
  });

  it('deja pendiente un conflicto temporal cuando la fuente oficial es posterior', async () => {
    const { service, tx } = escenario(1, 'TRASPASO');
    tx.traspasoResponsabilidad.findUnique.mockResolvedValue({ fechaEfectivaFirmada: new Date('2026-08-01') });
    const resultado = await service.conciliar('elemento-1', 'usuario-1');
    expect(resultado).toMatchObject({ reglaAplicada: 'CONFLICTO_TEMPORAL_PENDIENTE', modificado: false });
    expect(tx.asignacionResponsable.create).not.toHaveBeenCalled();
  });

  it('no sobrescribe una resolución manual al reejecutar la conciliación', async () => {
    const { service, tx } = escenario(1, 'RESOLUCION_MANUAL');
    const resultado = await service.conciliar('elemento-1', 'usuario-1');
    expect(resultado).toMatchObject({
      reglaAplicada: 'RESOLUCION_MANUAL_EXISTENTE',
      profesorResponsableId: 'profesor-previo', modificado: false,
    });
    expect(tx.asignacionResponsable.create).not.toHaveBeenCalled();
  });

  describe('elementosPorProfesor', () => {
    it('devuelve lista plana de elementos cuando agrupado es false', async () => {
      const tx = {
        profesorResponsable: {
          findUnique: jest.fn().mockResolvedValue({ id: 'prof-1', nombre: 'Profesor Uno' }),
        },
        elemento: {
          findMany: jest.fn().mockResolvedValue([
            { id: 'el-1', nombre: 'Elemento A', placa: 'PL-1', estadoResponsabilidad: 'CONFIRMADO' },
          ]),
        },
      };
      const prisma = tx as unknown as PrismaService;
      const service = new ConciliacionService(prisma, {} as unknown as AuditService, {} as unknown as AlertasService);

      const res = await service.elementosPorProfesor('prof-1', false);
      expect(Array.isArray(res)).toBe(true);
      expect(res).toHaveLength(1);
      expect(tx.elemento.findMany).toHaveBeenCalledWith(expect.objectContaining({
        where: expect.objectContaining({
          vigenteHasta: null,
          asignacionesResponsable: { some: { profesorResponsableId: 'prof-1', vigenteHasta: null } },
        }),
      }));
    });

    it('devuelve vista agrupada completa con confirmados, pendientes, inconsistencias y bajas cuando agrupado es true (RF-021)', async () => {
      const elementoConfirmado = { id: 'el-1', nombre: 'Elemento Confirmado', placa: 'PL-1', estadoResponsabilidad: 'CONFIRMADO' };
      const elementoBaja = { id: 'el-2', nombre: 'Elemento Dado de Baja', placa: 'PL-2', estadoResponsabilidad: 'CONFIRMADO', estadoAdministrativo: 'DADO_DE_BAJA' };
      const elementoInconsistente = { id: 'el-3', nombre: 'Elemento Inconsistente', placa: 'PL-3', estadoResponsabilidad: 'INCONSISTENCIA' };
      const elementoPendiente = { id: 'el-4', nombre: 'Elemento Pendiente', placa: 'PL-4', estadoResponsabilidad: 'PENDIENTE' };

      const tx = {
        profesorResponsable: {
          findUnique: jest.fn().mockResolvedValue({ id: 'prof-1', nombre: 'Profesor Uno' }),
        },
        filaInventarioProfesor: {
          findMany: jest.fn().mockResolvedValue([
            { placaNormalizada: 'PL3', placa: 'PL-3', descripcionLiteral: 'Desc 3' },
            { placaNormalizada: 'PL4', placa: 'PL-4', descripcionLiteral: 'Desc 4' },
          ]),
        },
        elemento: {
          findMany: jest.fn()
            // 1. confirmados
            .mockResolvedValueOnce([elementoConfirmado])
            // 2. bajas
            .mockResolvedValueOnce([elementoBaja])
            // 3. inconsistencias
            .mockResolvedValueOnce([elementoInconsistente])
            // 4. pendientes
            .mockResolvedValueOnce([elementoPendiente]),
        },
      };
      const prisma = tx as unknown as PrismaService;
      const service = new ConciliacionService(prisma, {} as unknown as AuditService, {} as unknown as AlertasService);

      const res = (await service.elementosPorProfesor('prof-1', true)) as {
        profesorId: string;
        nombreProfesor: string;
        totales: { confirmados: number; pendientes: number; inconsistencias: number; bajas: number };
        confirmados: unknown[];
        pendientes: unknown[];
        inconsistencias: unknown[];
        bajas: unknown[];
      };

      expect(res.profesorId).toBe('prof-1');
      expect(res.nombreProfesor).toBe('Profesor Uno');
      expect(res.totales).toEqual({
        confirmados: 1,
        bajas: 1,
        inconsistencias: 1,
        pendientes: 1,
      });
      expect(res.confirmados).toHaveLength(1);
      expect(res.bajas).toHaveLength(1);
      expect(res.inconsistencias).toHaveLength(1);
      expect(res.pendientes).toHaveLength(1);
    });
  });
});
