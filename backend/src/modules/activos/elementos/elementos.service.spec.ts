import { NotFoundException } from '@nestjs/common';
import {
  EstadoAdministrativo,
  EstadoObsolescencia,
  EstadoOperativo,
  EstadoResponsabilidad,
  EstadoUbicacion,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import type { AuditService } from '../../../platform/audit/audit.service';
import { ElementosService } from './elementos.service';
import {
  EstadoAdministrativo as EstadoAdministrativoDominio,
  EstadoObsolescencia as EstadoObsolescenciaDominio,
  EstadoOperativo as EstadoOperativoDominio,
  EstadoResponsabilidad as EstadoResponsabilidadDominio,
  EstadoUbicacion as EstadoUbicacionDominio,
} from '../domain/estados';

function crearServicio(prisma: PrismaService, audit = { registrar: jest.fn() }) {
  return new ElementosService(prisma, audit as unknown as AuditService);
}

const ubicacion = { id: '11111111-1111-4111-8111-111111111111', nombre: 'Aula 101' };

function crearPrismaPrueba(existeUbicacion: boolean): PrismaService {
  const transaccion = {
    ubicacion: {
      findFirst: jest.fn().mockResolvedValue(existeUbicacion ? ubicacion : null),
    },
    elemento: {
      create: jest.fn().mockResolvedValue({
        id: '22222222-2222-4222-8222-222222222222',
        nombre: 'Video beam',
        placa: 'ab - 12.3',
        ubicacionActualId: ubicacion.id,
        estadoAdministrativo: EstadoAdministrativo.VIGENTE,
        estadoOperativo: EstadoOperativo.NO_VERIFICADO,
        estadoObsolescencia: EstadoObsolescencia.NO_DETERMINADA,
        estadoUbicacion: EstadoUbicacion.EN_UBICACION,
        estadoResponsabilidad: EstadoResponsabilidad.PENDIENTE,
        ubicacionActual: ubicacion,
      }),
    },
  };

  return {
    $transaction: jest.fn(
      async (operacion: (tx: typeof transaccion) => Promise<unknown>) => operacion(transaccion),
    ),
  } as unknown as PrismaService;
}

describe('ElementosService', () => {
  it('crea un elemento con historia inicial y placa normalizada', async () => {
    const prisma = crearPrismaPrueba(true);
    const service = crearServicio(prisma);

    const resultado = await service.crear({
      nombre: 'Video beam',
      ubicacionId: ubicacion.id,
      placa: 'ab - 12.3',
      actorId: 'usuario-1',
    });

    expect(resultado.placa).toBe('ab - 12.3');
    expect(resultado.estados.ubicacion).toBe('EN_UBICACION');
  });

  it('crea un elemento sin placa y persiste valores normalizados nulos', async () => {
    const crearElemento = jest.fn().mockResolvedValue({
      id: '22222222-2222-4222-8222-222222222222',
      nombre: 'Mesa de laboratorio',
      placa: null,
      ubicacionActualId: ubicacion.id,
      estadoAdministrativo: EstadoAdministrativo.VIGENTE,
      estadoOperativo: EstadoOperativo.NO_VERIFICADO,
      estadoObsolescencia: EstadoObsolescencia.NO_DETERMINADA,
      estadoUbicacion: EstadoUbicacion.EN_UBICACION,
      estadoResponsabilidad: EstadoResponsabilidad.PENDIENTE,
      ubicacionActual: ubicacion,
    });
    const transaccion = {
      ubicacion: { findFirst: jest.fn().mockResolvedValue(ubicacion) },
      elemento: { create: crearElemento },
    };
    const prisma = {
      $transaction: jest.fn(
        async (operacion: (tx: typeof transaccion) => Promise<unknown>) => operacion(transaccion),
      ),
    } as unknown as PrismaService;

    const resultado = await crearServicio(prisma).crear({
      nombre: 'Mesa de laboratorio',
      ubicacionId: ubicacion.id,
      actorId: 'usuario-1',
    });

    expect(resultado.placa).toBeNull();
    expect(crearElemento).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ placa: null, placaNormalizada: null }),
    }));
  });

  it('rechaza una ubicación inexistente', async () => {
    const service = crearServicio(crearPrismaPrueba(false));

    await expect(
      service.crear({
        nombre: 'Video beam',
        ubicacionId: ubicacion.id,
        actorId: 'usuario-1',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('traduce una placa duplicada vigente al conflicto público esperado', async () => {
    const prisma = {
      $transaction: jest.fn().mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Restricción única', {
          code: 'P2002',
          clientVersion: '6.19.0',
        }),
      ),
    } as unknown as PrismaService;

    await expect(
      crearServicio(prisma).crear({
        nombre: 'Video beam',
        ubicacionId: ubicacion.id,
        placa: 'AB-123',
        actorId: 'usuario-1',
      }),
    ).rejects.toMatchObject({
      response: { codigo: 'PLACA_DUPLICADA' },
    });
  });

  it('consulta elementos con filtros y paginación', async () => {
    const elemento = {
      id: '22222222-2222-4222-8222-222222222222',
      nombre: 'Video beam',
      placa: 'AB-123',
      ubicacionActualId: ubicacion.id,
      estadoAdministrativo: EstadoAdministrativo.VIGENTE,
      estadoUbicacion: EstadoUbicacion.EN_UBICACION,
    };
    const buscarElementos = jest.fn().mockResolvedValue([elemento]);
    const contarElementos = jest.fn().mockResolvedValue(1);
    const prisma = {
      elemento: {
        findMany: buscarElementos,
        count: contarElementos,
      },
      $transaction: jest.fn().mockResolvedValue([[elemento], 1]),
    } as unknown as PrismaService;
    const service = crearServicio(prisma);

    const resultado = await service.listar({
      buscar: 'beam',
      placa: 'ab-123',
      ubicacionId: ubicacion.id,
      profesorId: '33333333-3333-4333-8333-333333333333',
      pagina: 1,
      tamano: 25,
    });

    expect(resultado).toEqual({ items: [elemento], total: 1, pagina: 1, tamano: 25 });
    expect(buscarElementos).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          AND: expect.arrayContaining([
            { ubicacionActualId: ubicacion.id },
            {
              asignacionesResponsable: {
                some: {
                  profesorResponsableId: '33333333-3333-4333-8333-333333333333',
                  vigenteHasta: null,
                },
              },
            },
          ]),
        }),
      }),
    );
  });

  it('construye la vista por aula desde la ubicación actual', async () => {
    const buscarElementos = jest.fn().mockResolvedValue([]);
    const prisma = {
      elemento: { findMany: buscarElementos, count: jest.fn().mockResolvedValue(0) },
      $transaction: jest.fn().mockResolvedValue([[], 0]),
    } as unknown as PrismaService;

    await crearServicio(prisma).listar({
      aulaId: ubicacion.id,
      pagina: 1,
      tamano: 25,
    });

    expect(buscarElementos).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          AND: [{ ubicacionActual: { is: { id: ubicacion.id, tipo: 'AULA' } } }],
        },
      }),
    );
  });

  it.each(['AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA', 'texto sin UUID'])('busca %s conservando filtros, ámbitos y paginación', async (buscar) => {
    const findMany = jest.fn().mockResolvedValue([]);
    const count = jest.fn().mockResolvedValue(0);
    const prisma = { elemento: { findMany, count },
      $transaction: async (consultas: Promise<unknown>[]) => Promise.all(consultas) } as unknown as PrismaService;
    await crearServicio(prisma).listar({ buscar, ubicacionId: ubicacion.id, pagina: 2, tamano: 5 }, [ubicacion.id]);
    const alternativas = [
      { nombre: { contains: buscar, mode: 'insensitive' } },
      { placa: { contains: buscar, mode: 'insensitive' } },
      ...(buscar.startsWith('A') ? [{ id: buscar.toLowerCase() }] : []),
    ];
    const where = { AND: [{ AND: [{ OR: alternativas }, { ubicacionActualId: ubicacion.id }] },
      { ubicacionActualId: { in: [ubicacion.id] } }] };
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where, skip: 5, take: 5 }));
    expect(count).toHaveBeenCalledWith({ where });
  });

  it('filtra listado y total por las aulas autorizadas antes de paginar', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const count = jest.fn().mockResolvedValue(0);
    const prisma = { elemento: { findMany, count },
      $transaction: async (consultas: Promise<unknown>[]) => Promise.all(consultas) } as unknown as PrismaService;
    await crearServicio(prisma).listar({ pagina: 2, tamano: 10 }, [ubicacion.id]);
    const filtro = { AND: [{}, { ubicacionActualId: { in: [ubicacion.id] } }] };
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where: filtro, skip: 10, take: 10 }));
    expect(count).toHaveBeenCalledWith({ where: filtro });
  });

  it('limita detalle e historial al ámbito en las consultas a Prisma', async () => {
    const findUnique = jest.fn().mockResolvedValue(null);
    const tx = { elemento: { findUnique } };
    const prisma = { elemento: { findUnique },
      $transaction: async (operacion: (cliente: typeof tx) => Promise<unknown>) => operacion(tx) } as unknown as PrismaService;
    const service = crearServicio(prisma);
    await expect(service.detalle('elemento-1', [ubicacion.id])).resolves.toBeNull();
    await expect(service.historial('elemento-1', [ubicacion.id])).rejects.toMatchObject({ status: 404 });
    expect(findUnique).toHaveBeenCalledTimes(2);
    for (const [consulta] of findUnique.mock.calls) {
      expect(consulta.where).toEqual({ id: 'elemento-1', ubicacionActualId: { in: [ubicacion.id] } });
    }
  });

  it('mantiene disponible en consultas un elemento con datos opcionales faltantes', async () => {
    const incompleto = {
      id: '22222222-2222-4222-8222-222222222222',
      nombre: 'Elemento pendiente de caracterización',
      placa: null,
      ubicacionActualId: ubicacion.id,
      estadoAdministrativo: EstadoAdministrativo.VIGENTE,
      estadoUbicacion: EstadoUbicacion.EN_UBICACION,
    };
    const prisma = {
      elemento: {
        findMany: jest.fn().mockResolvedValue([incompleto]),
        count: jest.fn().mockResolvedValue(1),
      },
      $transaction: jest.fn().mockResolvedValue([[incompleto], 1]),
    } as unknown as PrismaService;

    const resultado = await crearServicio(prisma).listar({ pagina: 1, tamano: 25 });

    expect(resultado.items).toEqual([incompleto]);
  });

  it('devuelve el detalle y el responsable vigente', async () => {
    const prisma = {
      elemento: {
        findUnique: jest.fn().mockResolvedValue({
          id: '22222222-2222-4222-8222-222222222222',
          nombre: 'Video beam',
          placa: 'AB-123',
          ubicacionActualId: ubicacion.id,
          estadoAdministrativo: EstadoAdministrativo.VIGENTE,
          estadoOperativo: EstadoOperativo.NO_VERIFICADO,
          estadoObsolescencia: EstadoObsolescencia.NO_DETERMINADA,
          estadoUbicacion: EstadoUbicacion.EN_UBICACION,
          estadoResponsabilidad: EstadoResponsabilidad.CONFIRMADO,
          ubicacionActual: ubicacion,
          asignacionesResponsable: [
            { profesorResponsable: { id: 'profesor-1', nombre: 'Ada Lovelace' } },
          ],
        }),
      },
    } as unknown as PrismaService;
    const service = crearServicio(prisma);

    const resultado = await service.detalle('22222222-2222-4222-8222-222222222222');

    expect(resultado?.responsableActual).toEqual({ id: 'profesor-1', nombre: 'Ada Lovelace' });
  });

  it('actualiza el estado y agrega una entrada de historial', async () => {
    const actual = {
      estadoAdministrativo: EstadoAdministrativo.VIGENTE,
      estadoOperativo: EstadoOperativo.NO_VERIFICADO,
      estadoObsolescencia: EstadoObsolescencia.NO_DETERMINADA,
      estadoUbicacion: EstadoUbicacion.EN_UBICACION,
      estadoResponsabilidad: EstadoResponsabilidad.PENDIENTE,
    };
    const elementoActualizado = {
      id: '22222222-2222-4222-8222-222222222222',
      nombre: 'Video beam',
      placa: 'AB-123',
      ubicacionActualId: ubicacion.id,
      ...actual,
      estadoOperativo: EstadoOperativoDominio.FUNCIONANDO,
      ubicacionActual: ubicacion,
    };
    const actualizar = jest.fn().mockResolvedValue(elementoActualizado);
    const transaccion = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'elemento-1' }]),
      elemento: {
        findUnique: jest.fn().mockResolvedValue(actual),
        update: actualizar,
      },
    };
    const prisma = {
      $transaction: jest.fn(
        async (operacion: (tx: typeof transaccion) => Promise<unknown>) => operacion(transaccion),
      ),
    } as unknown as PrismaService;
    const service = crearServicio(prisma);

    const resultado = await service.actualizar(elementoActualizado.id, {
      estadoOperativo: EstadoOperativoDominio.FUNCIONANDO,
      actorId: 'usuario-1',
    });

    expect(resultado.estados.operativo).toBe(EstadoOperativo.FUNCIONANDO);
    expect(actualizar).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ estadosHistoricos: expect.any(Object) }),
      }),
    );
  });

  it('unifica el historial por secuencia aunque la fecha efectiva difiera', async () => {
    const masAntiguo = new Date('2026-10-01T10:00:00.000Z');
    const masReciente = new Date('2026-10-04T10:00:00.000Z');
    const verificacionEn = new Date('2026-10-03T10:00:00.000Z');
    const prisma = {
      registroImportacion: { findMany: jest.fn().mockResolvedValue([]) },
      elemento: {
        findUnique: jest.fn().mockResolvedValue({
          id: '22222222-2222-4222-8222-222222222222',
          registrosHistorial: [
            { tipo: 'ESTADO', eventoId: 'estado-1', secuencia: 1, fechaRegistro: masAntiguo },
            { tipo: 'OBSERVACION', eventoId: 'observacion-1', secuencia: 2, fechaRegistro: masReciente },
            { tipo: 'VERIFICACION', eventoId: 'verificacion-1', secuencia: 3, fechaRegistro: verificacionEn },
            { tipo: 'ESTADO', eventoId: 'estado-2', secuencia: 4, fechaRegistro: verificacionEn },
          ],
          estadosHistoricos: [
            {
              id: 'estado-1',
              registradoEn: masAntiguo,
              fuente: 'ALTA_MANUAL',
              fuenteId: 'ALTA_MANUAL',
              actorId: 'usuario-1',
              estadoAdministrativo: EstadoAdministrativo.VIGENTE,
              estadoOperativo: EstadoOperativo.NO_VERIFICADO,
              estadoObsolescencia: EstadoObsolescencia.NO_DETERMINADA,
              estadoUbicacion: EstadoUbicacion.EN_UBICACION,
              estadoResponsabilidad: EstadoResponsabilidad.PENDIENTE,
            },
            {
              id: 'estado-2',
              registradoEn: verificacionEn,
              fuente: 'VERIFICACION',
              fuenteId: 'verificacion-1',
              actorId: 'usuario-2',
              estadoAdministrativo: EstadoAdministrativo.VIGENTE,
              estadoOperativo: EstadoOperativo.FUNCIONANDO,
              estadoObsolescencia: EstadoObsolescencia.NO_OBSOLETO,
              estadoUbicacion: EstadoUbicacion.EN_UBICACION,
              estadoResponsabilidad: EstadoResponsabilidad.PENDIENTE,
            },
          ],
          asignacionesUbicacion: [],
          asignacionesResponsable: [],
          mantenimientos: [],
          observaciones: [
            {
              id: 'observacion-1',
              creadoEn: masReciente,
              texto: 'Verificado visualmente',
              procesoOrigenId: null,
              actorId: 'usuario-2',
            },
          ],
          evidencias: [],
          verificaciones: [{
            id: 'verificacion-1',
            verificadaEn: verificacionEn,
            observacion: null,
            actorId: 'usuario-2',
            ubicacionObservada: ubicacion,
          }],
        }),
      },
    } as unknown as PrismaService;
    Object.assign(prisma, { $transaction: async (operacion: (tx: PrismaService) => unknown) => operacion(prisma) });
    const service = crearServicio(prisma);

    const resultado = await service.historial('22222222-2222-4222-8222-222222222222');

    expect(resultado.map((evento) => evento.tipo)).toEqual([
      'ESTADO', 'VERIFICACION', 'OBSERVACION', 'ESTADO',
    ]);
    expect(resultado.map((evento) => evento.secuencia)).toEqual([4, 3, 2, 1]);
    expect(resultado[2].registradoEn).toEqual(masReciente);
    expect(resultado.filter((evento) => evento.tipo === 'ESTADO').map((evento) => evento.estados.operativo))
      .toEqual([EstadoOperativo.FUNCIONANDO, EstadoOperativo.NO_VERIFICADO]);
  });

  it('incluye responsables históricos y mantenimientos en la misma línea de tiempo', async () => {
    const fechaResponsable = new Date('2026-10-01T10:00:00.000Z');
    const fechaMantenimiento = new Date('2026-10-03T10:00:00.000Z');
    const prisma = {
      elemento: { findUnique: jest.fn().mockResolvedValue({
        id: 'elemento-1', estadosHistoricos: [], asignacionesUbicacion: [],
        registrosHistorial: [
          { tipo: 'RESPONSABILIDAD', eventoId: 'asignacion-1', secuencia: 1, fechaRegistro: fechaResponsable },
          { tipo: 'MANTENIMIENTO', eventoId: 'mantenimiento-1', secuencia: 2, fechaRegistro: fechaMantenimiento },
        ],
        asignacionesResponsable: [{
          id: 'asignacion-1', vigenteDesde: fechaResponsable, vigenteHasta: fechaMantenimiento,
          fuente: 'CONCILIACION', fuenteId: 'inventario-1', actorId: 'usuario-1',
          estado: EstadoResponsabilidad.CONFIRMADO,
          profesorResponsable: { id: 'profesor-1', nombre: 'Ada' },
        }],
        mantenimientos: [{
          id: 'mantenimiento-1', realizadoEn: fechaMantenimiento, creadoEn: fechaMantenimiento,
          tipo: 'PREVENTIVO', descripcion: 'Limpieza', responsable: 'Técnico',
          resultado: 'Operativo', estadoOperativoResultante: EstadoOperativo.FUNCIONANDO,
        }],
        observaciones: [], evidencias: [], verificaciones: [],
      }) },
    } as unknown as PrismaService;
    Object.assign(prisma, { $transaction: async (operacion: (tx: PrismaService) => unknown) => operacion(prisma) });
    const eventos = await crearServicio(prisma).historial('elemento-1');
    expect(eventos.map((evento) => evento.tipo)).toEqual(['MANTENIMIENTO', 'RESPONSABILIDAD']);
    expect(eventos[0]).toMatchObject({ clase: 'PREVENTIVO', responsable: 'Técnico' });
    expect(eventos[1]).toMatchObject({
      profesorResponsable: { id: 'profesor-1', nombre: 'Ada' }, vigenteHasta: fechaMantenimiento,
    });
  });

  it('rechaza un evento que no tiene registro de secuencia', async () => {
    const elemento = { id: 'e1', registrosHistorial: [], estadosHistoricos: [], asignacionesUbicacion: [],
      asignacionesResponsable: [], mantenimientos: [], evidencias: [], verificaciones: [],
      observaciones: [{ id: 'o1', creadoEn: new Date(), texto: 'Sin secuencia', procesoOrigenId: null, actorId: 'actor' }] };
    const prisma = { $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn({
      elemento: { findUnique: async () => elemento },
    }) } as unknown as PrismaService;
    await expect(crearServicio(prisma).historial('e1')).rejects.toThrow('Falta registro de historial OBSERVACION:o1');
  });

  it('registra una observación sin alterar el elemento', async () => {
    const creadaEn = new Date('2026-10-02T10:00:00.000Z');
    const transaccion = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'elemento-1' }]),
      elemento: { findUnique: jest.fn().mockResolvedValue({ id: 'elemento-1' }) },
      observacion: {
        create: jest.fn().mockResolvedValue({
          id: 'observacion-1',
          texto: 'Pendiente de revisión',
          procesoOrigenId: null,
          actorId: 'usuario-1',
          creadoEn: creadaEn,
        }),
      },
    };
    const prisma = {
      $transaction: jest.fn(
        async (operacion: (tx: typeof transaccion) => Promise<unknown>) => operacion(transaccion),
      ),
    } as unknown as PrismaService;
    const service = crearServicio(prisma);

    const resultado = await service.agregarObservacion('elemento-1', {
      texto: 'Pendiente de revisión',
      actorId: 'usuario-1',
    });

    expect(resultado.texto).toBe('Pendiente de revisión');
  });

  it('registra una evidencia por referencia de almacenamiento', async () => {
    const transaccion = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'elemento-1' }]),
      elemento: { findUnique: jest.fn().mockResolvedValue({ id: 'elemento-1' }) },
      archivoAlmacenado: { findFirst: jest.fn().mockResolvedValue({ id: '11111111-1111-4111-8111-111111111111', nombreOriginal: 'imagen.jpg', mime: 'image/jpeg' }) },
      evidencia: {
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
    };
    const prisma = {
      $transaction: jest.fn(
        async (operacion: (tx: typeof transaccion) => Promise<unknown>) => operacion(transaccion),
      ),
    } as unknown as PrismaService;

    const resultado = await crearServicio(prisma).agregarEvidencia('elemento-1', {
      referenciaAlmacenamiento: '11111111-1111-4111-8111-111111111111',
      nombre: 'imagen.jpg',
      mime: 'image/jpeg',
      actorId: 'usuario-1',
    });

    expect(resultado.referenciaAlmacenamiento).toBe('11111111-1111-4111-8111-111111111111');
  });

  it.each([
    ['no-uuid', null, 'REFERENCIA_EVIDENCIA_INVALIDA'],
    ['11111111-1111-4111-8111-111111111111', null, 'EVIDENCIA_ALMACENADA_NO_ENCONTRADA'],
    ['11111111-1111-4111-8111-111111111111', { id: 'a', nombreOriginal: 'otro.png', mime: 'image/png' }, 'METADATOS_EVIDENCIA_INCONGRUENTES'],
    ['11111111-1111-4111-8111-111111111111', { id: 'a', nombreOriginal: 'imagen.jpg', mime: 'image/png' }, 'METADATOS_EVIDENCIA_INCONGRUENTES'],
  ])('rechaza referencia o metadatos inválidos de evidencia: %s', async (referencia, archivo, codigo) => {
    const tx = { $queryRaw: jest.fn().mockResolvedValue([{ id: 'e1' }]), elemento: { findUnique: jest.fn().mockResolvedValue({ id: 'e1' }) },
      archivoAlmacenado: { findFirst: jest.fn().mockResolvedValue(archivo) }, evidencia: { create: jest.fn() } };
    const prisma = { $transaction: async (operacion: (cliente: typeof tx) => Promise<unknown>) => operacion(tx) } as unknown as PrismaService;
    await expect(crearServicio(prisma).agregarEvidencia('e1', { referenciaAlmacenamiento: referencia,
      nombre: 'imagen.jpg', mime: 'image/jpeg', actorId: 'actor' })).rejects.toMatchObject({ response: { codigo } });
    expect(tx.evidencia.create).not.toHaveBeenCalled();
    if (referencia !== 'no-uuid') expect(tx.archivoAlmacenado.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: referencia, tipo: 'EVIDENCIA' } }));
  });

  it('rechaza un archivo existente de un tipo diferente a EVIDENCIA', async () => {
    const archivo = { id: '11111111-1111-4111-8111-111111111111', tipo: 'FOTOGRAFIA' };
    const tx = { $queryRaw: jest.fn().mockResolvedValue([{ id: 'e1' }]), elemento: { findUnique: jest.fn().mockResolvedValue({ id: 'e1' }) },
      archivoAlmacenado: { findFirst: jest.fn().mockImplementation(async ({ where }) =>
        where.id === archivo.id && where.tipo === archivo.tipo ? archivo : null) } };
    const prisma = { $transaction: async (operacion: (cliente: typeof tx) => Promise<unknown>) => operacion(tx) } as unknown as PrismaService;
    await expect(crearServicio(prisma).agregarEvidencia('e1', { referenciaAlmacenamiento: archivo.id,
      nombre: 'imagen.jpg', mime: 'image/jpeg', actorId: 'actor' }))
      .rejects.toMatchObject({ response: { codigo: 'EVIDENCIA_ALMACENADA_NO_ENCONTRADA' } });
  });

  it('registra una verificación y actualiza los estados permitidos', async () => {
    const transaccion = {
      $queryRaw: jest.fn().mockResolvedValueOnce([{ id: 'elemento-1' }])
        .mockResolvedValueOnce([{ fecha: new Date('2026-10-02T10:00:00.000Z') }]),
      elemento: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'elemento-1',
          estadoAdministrativo: EstadoAdministrativo.VIGENTE,
          estadoUbicacion: EstadoUbicacion.EN_UBICACION,
          estadoResponsabilidad: EstadoResponsabilidad.PENDIENTE,
        }),
        update: jest.fn().mockResolvedValue({}),
      },
      ubicacion: { findFirst: jest.fn().mockResolvedValue({ id: ubicacion.id }) },
      verificacion: {
        create: jest.fn().mockResolvedValue({
          id: 'verificacion-1',
          elementoId: 'elemento-1',
          ubicacionObservadaId: ubicacion.id,
          estadoOperativo: EstadoOperativo.FUNCIONANDO,
          estadoObsolescencia: EstadoObsolescencia.NO_OBSOLETO,
          verificadaEn: new Date('2026-10-02T10:00:00.000Z'),
        }),
      },
      evidencia: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const prisma = {
      $transaction: jest.fn(
        async (operacion: (tx: typeof transaccion) => Promise<unknown>) => operacion(transaccion),
      ),
    } as unknown as PrismaService;

    const resultado = await crearServicio(prisma).verificarFisicamente('elemento-1', {
      ubicacionObservadaId: ubicacion.id,
      estadoAdministrativo: EstadoAdministrativoDominio.VIGENTE,
      estadoOperativo: EstadoOperativoDominio.FUNCIONANDO,
      estadoObsolescencia: EstadoObsolescenciaDominio.NO_OBSOLETO,
      estadoUbicacion: EstadoUbicacionDominio.EN_UBICACION,
      estadoResponsabilidad: EstadoResponsabilidadDominio.PENDIENTE,
      evidenciaIds: [],
      actorId: 'usuario-1',
    });

    expect(resultado.estadoOperativo).toBe(EstadoOperativo.FUNCIONANDO);
    expect(transaccion.elemento.update).toHaveBeenCalledWith({
      where: { id: 'elemento-1' },
      data: expect.objectContaining({
        estadosHistoricos: {
          create: expect.objectContaining({
            estadoOperativo: EstadoOperativo.FUNCIONANDO,
            estadoObsolescencia: EstadoObsolescencia.NO_OBSOLETO,
            fuente: 'VERIFICACION',
            fuenteId: 'verificacion-1',
          }),
        },
      }),
    });
  });

  it('conserva el estado anterior y muestra el posterior al verificar', async () => {
    const inicial = new Date('2026-10-01T10:00:00.000Z');
    const verificadaEn = new Date('2026-10-02T10:00:00.000Z');
    const estadosHistoricos = [{
      id: 'estado-inicial', registradoEn: inicial, fuente: 'ALTA_MANUAL',
      fuenteId: 'ALTA_MANUAL', actorId: 'usuario-1',
      estadoAdministrativo: EstadoAdministrativo.VIGENTE,
      estadoOperativo: EstadoOperativo.NO_VERIFICADO,
      estadoObsolescencia: EstadoObsolescencia.NO_DETERMINADA,
      estadoUbicacion: EstadoUbicacion.EN_UBICACION,
      estadoResponsabilidad: EstadoResponsabilidad.PENDIENTE,
    }];
    const verificaciones: Array<{
      id: string; verificadaEn: Date; observacion: string | null;
      actorId: string; ubicacionObservada: typeof ubicacion;
    }> = [];
    const tx = {
      $queryRaw: jest.fn().mockResolvedValueOnce([{ id: 'elemento-1' }])
        .mockResolvedValueOnce([{ fecha: verificadaEn }]),
      elemento: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'elemento-1', estadoAdministrativo: EstadoAdministrativo.VIGENTE,
          estadoUbicacion: EstadoUbicacion.EN_UBICACION,
          estadoResponsabilidad: EstadoResponsabilidad.PENDIENTE,
        }),
        update: jest.fn().mockImplementation(async ({ data }) => {
          estadosHistoricos.push({
            id: 'estado-verificado', registradoEn: verificadaEn,
            ...data.estadosHistoricos.create,
          });
          return {};
        }),
      },
      ubicacion: { findFirst: jest.fn().mockResolvedValue({ id: ubicacion.id }) },
      verificacion: {
        create: jest.fn().mockImplementation(async ({ data }) => {
          verificaciones.push({
            id: 'verificacion-1', verificadaEn, observacion: data.observacion ?? null,
            actorId: data.actorId, ubicacionObservada: ubicacion,
          });
          return {
            id: 'verificacion-1', elementoId: 'elemento-1',
            ubicacionObservadaId: ubicacion.id,
            estadoOperativo: data.estadoOperativo,
            estadoObsolescencia: data.estadoObsolescencia,
            verificadaEn,
          };
        }),
      },
      evidencia: { findMany: jest.fn().mockResolvedValue([]) },
      registroImportacion: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const prisma = {
      $transaction: async (operacion: (client: typeof tx) => Promise<unknown>) => operacion(tx),
      elemento: {
        findUnique: async () => ({
          id: 'elemento-1', estadosHistoricos, asignacionesUbicacion: [],
          registrosHistorial: [
            { tipo: 'ESTADO', eventoId: 'estado-inicial', secuencia: 1, fechaRegistro: inicial },
            ...verificaciones.map((v) => ({ tipo: 'VERIFICACION', eventoId: v.id, secuencia: 2, fechaRegistro: verificadaEn })),
            ...estadosHistoricos.slice(1).map((e) => ({ tipo: 'ESTADO', eventoId: e.id, secuencia: 3, fechaRegistro: verificadaEn })),
          ],
          asignacionesResponsable: [], mantenimientos: [],
          observaciones: [], evidencias: [], verificaciones,
        }),
      },
    } as unknown as PrismaService;
    const buscarElemento = tx.elemento.findUnique;
    tx.elemento.findUnique = jest.fn().mockImplementation(async (argumento) => {
      if (argumento.select?.registrosHistorial) return prisma.elemento.findUnique({ where: { id: 'elemento-1' } });
      return buscarElemento(argumento);
    });
    const service = crearServicio(prisma);

    const antes = await service.historial('elemento-1');
    expect(antes.filter((evento) => evento.tipo === 'ESTADO').map((evento) => evento.estados.operativo))
      .toEqual([EstadoOperativo.NO_VERIFICADO]);

    await service.verificarFisicamente('elemento-1', {
      ubicacionObservadaId: ubicacion.id,
      estadoAdministrativo: EstadoAdministrativoDominio.VIGENTE,
      estadoOperativo: EstadoOperativoDominio.FUNCIONANDO,
      estadoObsolescencia: EstadoObsolescenciaDominio.NO_OBSOLETO,
      estadoUbicacion: EstadoUbicacionDominio.EN_UBICACION,
      estadoResponsabilidad: EstadoResponsabilidadDominio.PENDIENTE,
      evidenciaIds: [], actorId: 'usuario-2',
    });

    const despues = await service.historial('elemento-1');
    expect(despues.filter((evento) => evento.tipo === 'ESTADO').map((evento) => evento.estados.operativo))
      .toEqual([EstadoOperativo.FUNCIONANDO, EstadoOperativo.NO_VERIFICADO]);
    expect(despues.some((evento) => evento.tipo === 'VERIFICACION')).toBe(true);
  });
});
