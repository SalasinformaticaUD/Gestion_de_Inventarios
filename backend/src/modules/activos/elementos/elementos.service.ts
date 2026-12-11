import { datosTecnicosVigentes } from '../domain/datos-tecnicos-vigentes';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  EstadoAdministrativo as EstadoAdministrativoPrisma,
  EstadoObsolescencia as EstadoObsolescenciaPrisma,
  EstadoOperativo as EstadoOperativoPrisma,
  EstadoResponsabilidad as EstadoResponsabilidadPrisma,
  EstadoUbicacion as EstadoUbicacionPrisma,
  Prisma,
} from '@prisma/client';
import { ElementoDetalle, ElementoResumen } from '../contracts/activos-api';
import {
  EstadoAdministrativo,
  EstadoObsolescencia,
  EstadoOperativo,
  EstadoResponsabilidad,
  EstadoUbicacion,
} from '../domain/estados';
import { normalizarPlaca } from '../domain/normalizar-placa';
import { bloquearElemento } from '../domain/bloquear-elemento';
import { PrismaService } from '../../../prisma/prisma.service';
import { AuditService } from '../../../platform/audit/audit.service';
import { ConsultarElementosDto } from './dto/consultar-elementos.dto';
import { CreateElementoDto } from './dto/create-elemento.dto';
import { UpdateElementoDto } from './dto/update-elemento.dto';
import { CreateObservacionDto } from '../observaciones/dto/create-observacion.dto';
import { CreateEvidenciaDto } from '../evidencias/dto/create-evidencia.dto';
import { CreateVerificacionDto } from '../verificaciones/dto/create-verificacion.dto';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';
import { exigirAmbitoEscritura } from '../domain/autorizar-escritura';

const ESTADOS_INICIALES = Object.freeze({
  administrativo: EstadoAdministrativoPrisma.VIGENTE,
  operativo: EstadoOperativoPrisma.NO_VERIFICADO,
  obsolescencia: EstadoObsolescenciaPrisma.NO_DETERMINADA,
  ubicacion: EstadoUbicacionPrisma.EN_UBICACION,
  responsabilidad: EstadoResponsabilidadPrisma.SIN_FUNCIONARIO,
});

type ElementoConUbicacion = Prisma.ElementoGetPayload<{
  include: { ubicacionActual: true };
}>;

@Injectable()
export class ElementosService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  async crear(comando: CreateElementoDto, usuario?: UsuarioCosmos): Promise<ElementoDetalle> {
    const placa = comando.placa?.trim() || null;
    const placaNormalizada = normalizarPlaca(placa);

    try {
      const elemento = await this.prisma.$transaction(async (tx) => {
        const ubicacion = await tx.ubicacion.findFirst({
          where: { id: comando.ubicacionId, vigenteHasta: null },
          select: { id: true },
        });

        if (ubicacion === null) {
          throw new NotFoundException({ codigo: 'UBICACION_NO_ENCONTRADA' });
        }
        exigirAmbitoEscritura(usuario, ubicacion.id);

        const creado = await tx.elemento.create({
          data: {
            nombre: comando.nombre,
            placa,
            placaNormalizada,
            datosTecnicos: comando.atributosTecnicos,
            ubicacionActualId: ubicacion.id,
            estadoAdministrativo: ESTADOS_INICIALES.administrativo,
            estadoOperativo: ESTADOS_INICIALES.operativo,
            estadoObsolescencia: ESTADOS_INICIALES.obsolescencia,
            estadoUbicacion: ESTADOS_INICIALES.ubicacion,
            estadoResponsabilidad: ESTADOS_INICIALES.responsabilidad,
            asignacionesUbicacion: {
              create: {
                ubicacionId: ubicacion.id,
                fuente: 'ALTA_MANUAL',
                fuenteId: 'ALTA_MANUAL',
                actorId: comando.actorId,
              },
            },
            estadosHistoricos: {
              create: {
                estadoAdministrativo: ESTADOS_INICIALES.administrativo,
                estadoOperativo: ESTADOS_INICIALES.operativo,
                estadoObsolescencia: ESTADOS_INICIALES.obsolescencia,
                estadoUbicacion: ESTADOS_INICIALES.ubicacion,
                estadoResponsabilidad: ESTADOS_INICIALES.responsabilidad,
                fuente: 'ALTA_MANUAL',
                fuenteId: 'ALTA_MANUAL',
                actorId: comando.actorId,
              },
            },
          },
          include: { ubicacionActual: true },
        });

        return creado;
      });

      return this.aDetalle(elemento);
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException({ codigo: 'PLACA_DUPLICADA' });
      }

      throw error;
    }
  }

  async listar(consulta: ConsultarElementosDto, aulasPermitidas?: ReadonlyArray<string>): Promise<ListadoElementos> {
    const filtro = this.construirFiltro(consulta);
    const where: Prisma.ElementoWhereInput = aulasPermitidas === undefined
      ? filtro : { AND: [filtro, { ubicacionActualId: { in: [...aulasPermitidas] } }] };
    const [elementos, total] = await this.prisma.$transaction([
      this.prisma.elemento.findMany({
        where,
        select: {
          id: true, nombre: true, placa: true, ubicacionActualId: true,
          estadoAdministrativo: true, estadoUbicacion: true,
        },
        orderBy: [{ creadoEn: 'desc' }, { id: 'desc' }],
        skip: (consulta.pagina - 1) * consulta.tamano,
        take: consulta.tamano,
      }),
      this.prisma.elemento.count({ where }),
    ]);

    return {
      items: elementos.map((elemento) => ({
        id: elemento.id,
        nombre: elemento.nombre,
        placa: elemento.placa,
        ubicacionActualId: elemento.ubicacionActualId,
        estadoAdministrativo: elemento.estadoAdministrativo as EstadoAdministrativo,
        estadoUbicacion: elemento.estadoUbicacion as EstadoUbicacion,
      })),
      total,
      pagina: consulta.pagina,
      tamano: consulta.tamano,
    };
  }

  async detalle(id: string, aulasPermitidas?: ReadonlyArray<string>): Promise<ElementoDetalle | null> {
    const consulta = {
      where: aulasPermitidas === undefined ? { id } : { id, ubicacionActualId: { in: [...aulasPermitidas] } },
      include: {
        ubicacionActual: true,
        asignacionesResponsable: {
          where: { vigenteHasta: null },
          orderBy: { vigenteDesde: 'desc' },
          take: 1,
          include: { profesorResponsable: true },
        },
      },
    } satisfies Prisma.ElementoFindUniqueArgs;
    const elemento = await this.prisma.elemento.findUnique(consulta);

    if (elemento === null) {
      return null;
    }

    const asignacionActual = elemento.asignacionesResponsable[0] ?? null;
    return this.aDetalle(
      elemento,
      asignacionActual?.profesorResponsable === null || asignacionActual === null
        ? null
        : {
            id: asignacionActual.profesorResponsable.id,
            nombre: asignacionActual.profesorResponsable.nombre,
          },
    );
  }

  async actualizar(id: string, comando: UpdateElementoDto, usuario?: UsuarioCosmos): Promise<ElementoDetalle> {
    try {
      const elemento = await this.prisma.$transaction(async (tx) => {
        await bloquearElemento(tx, id);
        const actual = await tx.elemento.findUnique({
          where: { id },
          select: {
            datosTecnicos: true,
            hojaVida: { select: { datosTecnicos: true } },
            ubicacionActualId: true,
            estadoAdministrativo: true,
            estadoOperativo: true,
            estadoObsolescencia: true,
            estadoUbicacion: true,
            estadoResponsabilidad: true,
          },
        });
        if (actual === null) {
          throw new NotFoundException({ codigo: 'ELEMENTO_NO_ENCONTRADO' });
        }
        exigirAmbitoEscritura(usuario, actual.ubicacionActualId);

        const placaFueIncluida = Object.hasOwn(comando, 'placa');
        const placa = placaFueIncluida ? comando.placa?.trim() || null : undefined;
        const estadoOperativo = comando.estadoOperativo ?? actual.estadoOperativo;
        const estadoObsolescencia = comando.estadoObsolescencia ?? actual.estadoObsolescencia;
        const cambioEstado =
          estadoOperativo !== actual.estadoOperativo ||
          estadoObsolescencia !== actual.estadoObsolescencia;

        return tx.elemento.update({
          where: { id },
          data: {
            ...(comando.nombre === undefined ? {} : { nombre: comando.nombre }),
            ...(placaFueIncluida
              ? { placa, placaNormalizada: normalizarPlaca(placa) }
              : {}),
            ...(comando.estadoOperativo === undefined ? {} : { estadoOperativo }),
            ...(comando.estadoObsolescencia === undefined ? {} : { estadoObsolescencia }),
            ...(comando.atributosTecnicos === undefined
              ? {}
              : { datosTecnicos: { ...datosTecnicosVigentes(actual.hojaVida?.datosTecnicos, actual.datosTecnicos), ...comando.atributosTecnicos } }),
            ...(cambioEstado
              ? {
                  estadosHistoricos: {
                    create: {
                      estadoAdministrativo: actual.estadoAdministrativo,
                      estadoOperativo,
                      estadoObsolescencia,
                      estadoUbicacion: actual.estadoUbicacion,
                      estadoResponsabilidad: actual.estadoResponsabilidad,
                      fuente: 'EDICION_MANUAL',
                      fuenteId: id,
                      actorId: comando.actorId,
                    },
                  },
                }
              : {}),
          },
          include: { ubicacionActual: true },
        });
      });

      return this.aDetalle(elemento);
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException({ codigo: 'PLACA_DUPLICADA' });
      }

      throw error;
    }
  }

  async historial(id: string, aulasPermitidas?: ReadonlyArray<string>): Promise<ReadonlyArray<EventoHistorialElemento>> {
    const lectura = await this.prisma.$transaction(async (tx) => {
      const consulta = {
      where: aulasPermitidas === undefined ? { id } : { id, ubicacionActualId: { in: [...aulasPermitidas] } },
      select: {
        id: true,
        registrosHistorial: { select: { tipo: true, eventoId: true, secuencia: true, fechaRegistro: true } },
        estadosHistoricos: {
          orderBy: { registradoEn: 'desc' },
          select: {
            id: true, registradoEn: true, fuente: true, fuenteId: true, actorId: true,
            estadoAdministrativo: true, estadoOperativo: true, estadoObsolescencia: true,
            estadoUbicacion: true, estadoResponsabilidad: true,
          },
        },
        asignacionesUbicacion: {
          orderBy: { vigenteDesde: 'desc' },
          select: {
            id: true,
            vigenteDesde: true,
            vigenteHasta: true,
            fuente: true,
            fuenteId: true,
            actorId: true,
            ubicacion: { select: { id: true, nombre: true } },
          },
        },
        asignacionesResponsable: {
          orderBy: { vigenteDesde: 'desc' },
          select: {
            id: true, vigenteDesde: true, vigenteHasta: true, fuente: true,
            fuenteId: true, actorId: true, estado: true,
            profesorResponsable: { select: { id: true, nombre: true } },
          },
        },
        mantenimientos: {
          orderBy: { realizadoEn: 'desc' },
          select: { id: true, realizadoEn: true, creadoEn: true, tipo: true,
            descripcion: true, responsable: true, resultado: true, estadoOperativoResultante: true },
        },
        observaciones: {
          orderBy: { creadoEn: 'desc' },
          select: { id: true, creadoEn: true, texto: true, procesoOrigenId: true, actorId: true },
        },
        evidencias: {
          orderBy: { creadoEn: 'desc' },
          select: {
            id: true, creadoEn: true, actorId: true, nombre: true, mime: true,
            referenciaAlmacenamiento: true, procesoOrigenId: true, verificacionId: true,
          },
        },
        verificaciones: {
          orderBy: { verificadaEn: 'desc' },
          select: {
            id: true,
            verificadaEn: true,
            observacion: true,
            actorId: true,
            ubicacionObservada: { select: { id: true, nombre: true } },
          },
        },
      },
    } satisfies Prisma.ElementoFindUniqueArgs;
      const encontrado = await tx.elemento.findUnique(consulta);
      if (!encontrado) return { elemento: null, procedencias: [] };
      const procedencias = encontrado.verificaciones.length ? await tx.registroImportacion.findMany({
        where: {
          id: { in: encontrado.verificaciones.map(v => v.id) }, consolidadoEn: { not: null },
          importacion: { fuente: 'VERIFICACION_HISTORICA' },
        },
        select: { id: true, hoja: true, fila: true, resultado: true, importacion: { select: { id: true, archivoId: true, versionAdaptador: true } } },
      }) : [];
      return { elemento: encontrado, procedencias };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
    const { elemento, procedencias } = lectura;
    const porVerificacion = new Map(procedencias.map(p => [p.id, p]));
    if (elemento === null) {
      throw new NotFoundException({ codigo: 'ELEMENTO_NO_ENCONTRADO' });
    }

    const registros = new Map(elemento.registrosHistorial.map((r) => [`${r.tipo}:${r.eventoId}`, r]));
    const eventos = [
      ...elemento.estadosHistoricos.map((estado) => ({
        id: estado.id,
        tipo: 'ESTADO' as const,
        registradoEn: estado.registradoEn,
        actorId: estado.actorId,
        fuente: estado.fuente,
        fuenteId: estado.fuenteId,
        estados: {
          administrativo: estado.estadoAdministrativo as EstadoAdministrativo,
          operativo: estado.estadoOperativo as EstadoOperativo,
          obsolescencia: estado.estadoObsolescencia as EstadoObsolescencia,
          ubicacion: estado.estadoUbicacion as EstadoUbicacion,
          responsabilidad: estado.estadoResponsabilidad as EstadoResponsabilidad,
        },
      })),
      ...elemento.asignacionesUbicacion.map((asignacion) => ({
        id: asignacion.id,
        tipo: 'UBICACION' as const,
        registradoEn: asignacion.vigenteDesde,
        actorId: asignacion.actorId,
        fuente: asignacion.fuente,
        fuenteId: asignacion.fuenteId,
        ubicacion: asignacion.ubicacion,
        vigenteHasta: asignacion.vigenteHasta,
      })),
      ...elemento.asignacionesResponsable.map((asignacion) => ({
        id: asignacion.id,
        tipo: 'RESPONSABILIDAD' as const,
        registradoEn: asignacion.vigenteDesde,
        actorId: asignacion.actorId,
        fuente: asignacion.fuente,
        fuenteId: asignacion.fuenteId,
        estado: asignacion.estado as EstadoResponsabilidad,
        profesorResponsable: asignacion.profesorResponsable,
        vigenteHasta: asignacion.vigenteHasta,
      })),
      ...elemento.mantenimientos.map((mantenimiento) => ({
        id: mantenimiento.id,
        tipo: 'MANTENIMIENTO' as const,
        registradoEn: mantenimiento.realizadoEn,
        creadoEn: mantenimiento.creadoEn,
        clase: mantenimiento.tipo,
        descripcion: mantenimiento.descripcion,
        responsable: mantenimiento.responsable,
        resultado: mantenimiento.resultado,
        estadoOperativoResultante: mantenimiento.estadoOperativoResultante as EstadoOperativo | null,
      })),
      ...elemento.observaciones.map((observacion) => ({
        id: observacion.id,
        tipo: 'OBSERVACION' as const,
        registradoEn: observacion.creadoEn,
        actorId: observacion.actorId,
        texto: observacion.texto,
        procesoOrigenId: observacion.procesoOrigenId,
      })),
      ...elemento.evidencias.map((evidencia) => ({
        id: evidencia.id,
        tipo: 'EVIDENCIA' as const,
        registradoEn: evidencia.creadoEn,
        actorId: evidencia.actorId,
        nombre: evidencia.nombre,
        mime: evidencia.mime,
        referenciaAlmacenamiento: evidencia.referenciaAlmacenamiento,
        procesoOrigenId: evidencia.procesoOrigenId,
        verificacionId: evidencia.verificacionId,
      })),
      ...elemento.verificaciones.map((verificacion) => {
        const p = porVerificacion.get(verificacion.id);
        const resultado = p?.resultado as Prisma.JsonObject | undefined;
        const procedencia = p && typeof resultado?.revisorHistorico === 'string' ? {
          revisorHistorico: resultado.revisorHistorico, afectaEstadoVigente: resultado.afectaEstadoVigente === true,
          ...(typeof resultado.fechaOriginal === 'string' ? { fechaOriginal: resultado.fechaOriginal } : {}),
          ...(resultado.precisionFecha === 'DIA' ? { precisionFecha: 'DIA' as const } : {}),
          importacionId: p.importacion.id, archivoId: p.importacion.archivoId, versionAdaptador: p.importacion.versionAdaptador,
          hoja: p.hoja, fila: p.fila,
        } : undefined;
        return {
          id: verificacion.id,
          tipo: 'VERIFICACION' as const,
          registradoEn: verificacion.verificadaEn,
          actorId: verificacion.actorId,
          observacion: verificacion.observacion,
          ubicacion: verificacion.ubicacionObservada,
          ...(procedencia ? { procedencia } : {}),
        };
      }),
    ];
    return eventos.map((evento) => {
      const registro = registros.get(`${evento.tipo}:${evento.id}`);
      if (!registro) throw new Error(`Falta registro de historial ${evento.tipo}:${evento.id}`);
      return { ...evento, secuencia: registro.secuencia, fechaRegistro: registro.fechaRegistro };
    }).sort((izquierda, derecha) => derecha.secuencia - izquierda.secuencia);
  }

  async agregarObservacion(
    elementoId: string,
    comando: CreateObservacionDto,
    usuario?: UsuarioCosmos,
  ): Promise<ObservacionRegistrada> {
    return this.prisma.$transaction(async (tx) => {
      await bloquearElemento(tx, elementoId);
      const elemento = await tx.elemento.findUnique({
        where: { id: elementoId },
        select: { id: true, ubicacionActualId: true },
      });
      if (elemento === null) {
        throw new NotFoundException({ codigo: 'ELEMENTO_NO_ENCONTRADO' });
      }
      exigirAmbitoEscritura(usuario, elemento.ubicacionActualId);

      const observacion = await tx.observacion.create({
        data: {
          elementoId: elemento.id,
          texto: comando.texto,
          procesoOrigenId: comando.procesoOrigenId,
          actorId: comando.actorId,
        },
        select: {
          id: true,
          texto: true,
          procesoOrigenId: true,
          actorId: true,
          creadoEn: true,
        },
      });
      await this.audit.registrar({
        actorId: comando.actorId, accion: 'CREATE', entidad: 'Observacion', entidadId: observacion.id,
        fuente: 'NÚCLEO_ACTIVOS', valoresDespues: { elementoId, texto: observacion.texto,
          procesoOrigenId: observacion.procesoOrigenId },
      }, tx);
      return observacion;
    });
  }

  async agregarEvidencia(
    elementoId: string,
    comando: CreateEvidenciaDto,
    usuario?: UsuarioCosmos,
  ): Promise<EvidenciaRegistrada> {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(comando.referenciaAlmacenamiento)) {
      throw new BadRequestException({ codigo: 'REFERENCIA_EVIDENCIA_INVALIDA' });
    }
    return this.prisma.$transaction(async (tx) => {
      await bloquearElemento(tx, elementoId);
      const elemento = await tx.elemento.findUnique({
        where: { id: elementoId },
        select: { id: true, ubicacionActualId: true },
      });
      if (elemento === null) {
        throw new NotFoundException({ codigo: 'ELEMENTO_NO_ENCONTRADO' });
      }
      exigirAmbitoEscritura(usuario, elemento.ubicacionActualId);

      const archivo = await tx.archivoAlmacenado.findFirst({
        where: { id: comando.referenciaAlmacenamiento, tipo: 'EVIDENCIA',
          ...(usuario && !usuario.administrador ? { autorId: usuario.id } : {}) },
        select: { id: true, nombreOriginal: true, mime: true },
      });
      if (archivo === null) throw new NotFoundException({ codigo: 'EVIDENCIA_ALMACENADA_NO_ENCONTRADA' });
      if (archivo.nombreOriginal !== comando.nombre || archivo.mime !== comando.mime) {
        throw new BadRequestException({ codigo: 'METADATOS_EVIDENCIA_INCONGRUENTES' });
      }

      const evidencia = await tx.evidencia.create({
        data: {
          elementoId: elemento.id,
          referenciaAlmacenamiento: comando.referenciaAlmacenamiento,
          archivoAlmacenadoId: archivo.id,
          nombre: comando.nombre,
          mime: comando.mime,
          procesoOrigenId: comando.procesoOrigenId,
          actorId: comando.actorId,
        },
        select: {
          id: true,
          referenciaAlmacenamiento: true,
          nombre: true,
          mime: true,
          procesoOrigenId: true,
          actorId: true,
          creadoEn: true,
        },
      });
      await this.audit.registrar({
        actorId: comando.actorId, accion: 'CREATE', entidad: 'Evidencia', entidadId: evidencia.id,
        fuente: 'NÚCLEO_ACTIVOS', valoresDespues: { elementoId, nombre: evidencia.nombre,
          mime: evidencia.mime, referenciaAlmacenamiento: evidencia.referenciaAlmacenamiento },
      }, tx);
      return evidencia;
    });
  }

  async verificarFisicamente(
    elementoId: string,
    comando: CreateVerificacionDto,
    usuario?: UsuarioCosmos,
  ): Promise<VerificacionRegistrada> {
    /**
     * La verificación física prevalece para condición operativa y obsolescencia.
     * Ubicación y responsabilidad solo se registran como observadas: sus cambios
     * vigentes pertenecen, respectivamente, a Movimientos y Conciliación/Traspasos.
     */
    return this.prisma.$transaction(async (tx) => {
      // El bloqueo debe preceder a la lectura usada para construir historia y auditoría.
      if (!await bloquearElemento(tx, elementoId)) {
        throw new NotFoundException({ codigo: 'ELEMENTO_NO_ENCONTRADO' });
      }
      const [elemento, ubicacion] = await Promise.all([
        tx.elemento.findUnique({
          where: { id: elementoId },
          select: {
            id: true,
            ubicacionActualId: true,
            estadoAdministrativo: true,
            estadoOperativo: true,
            estadoObsolescencia: true,
            estadoUbicacion: true,
            estadoResponsabilidad: true,
          },
        }),
        tx.ubicacion.findFirst({
          where: { id: comando.ubicacionObservadaId, vigenteHasta: null },
          select: { id: true },
        }),
      ]);
      if (elemento === null) {
        throw new NotFoundException({ codigo: 'ELEMENTO_NO_ENCONTRADO' });
      }
      if (ubicacion === null) {
        throw new NotFoundException({ codigo: 'UBICACION_NO_ENCONTRADA' });
      }
      exigirAmbitoEscritura(usuario, elemento.ubicacionActualId);
      exigirAmbitoEscritura(usuario, ubicacion.id);

      if (comando.evidenciaIds.length > 0) {
        const evidencias = await tx.evidencia.findMany({
          where: { id: { in: [...comando.evidenciaIds] }, elementoId, verificacionId: null },
          select: { id: true },
        });
        if (evidencias.length !== comando.evidenciaIds.length) {
          throw new ConflictException({ codigo: 'EVIDENCIA_NO_DISPONIBLE' });
        }
      }

      // Las fechas de PostgreSQL por defecto reflejan el inicio de la transacción,
      // que puede ser anterior al bloqueo. Reservar un instante posterior al último
      // evento evita empates al convertir timestamps de PostgreSQL a Date de JS.
      const [reloj] = await tx.$queryRaw<Array<{ fecha: Date }>>`
        SELECT GREATEST(clock_timestamp(),
          COALESCE(MAX("verificadaEn") + INTERVAL '1 millisecond', clock_timestamp())) AS "fecha"
        FROM "Verificacion" WHERE "elementoId" = ${elementoId}::uuid
      `;

      const verificacion = await tx.verificacion.create({
        data: {
          elementoId,
          verificadaEn: reloj.fecha,
          ubicacionObservadaId: ubicacion.id,
          estadoAdministrativo: comando.estadoAdministrativo,
          estadoOperativo: comando.estadoOperativo,
          estadoObsolescencia: comando.estadoObsolescencia,
          estadoUbicacion: comando.estadoUbicacion,
          estadoResponsabilidad: comando.estadoResponsabilidad,
          observacion: comando.observacion,
          actorId: comando.actorId,
          evidencias:
            comando.evidenciaIds.length === 0
              ? undefined
              : { connect: comando.evidenciaIds.map((id) => ({ id })) },
        },
        select: {
          id: true,
          elementoId: true,
          ubicacionObservadaId: true,
          estadoOperativo: true,
          estadoObsolescencia: true,
          verificadaEn: true,
        },
      });

      await tx.elemento.update({
        where: { id: elemento.id },
        data: {
          estadoOperativo: comando.estadoOperativo,
          estadoObsolescencia: comando.estadoObsolescencia,
          estadosHistoricos: {
            create: {
              estadoAdministrativo: elemento.estadoAdministrativo,
              estadoOperativo: comando.estadoOperativo,
              estadoObsolescencia: comando.estadoObsolescencia,
              estadoUbicacion: elemento.estadoUbicacion,
              estadoResponsabilidad: elemento.estadoResponsabilidad,
              fuente: 'VERIFICACION',
              fuenteId: verificacion.id,
              actorId: comando.actorId,
              registradoEn: reloj.fecha,
            },
          },
        },
      });

      await this.audit.registrar({
        actorId: comando.actorId, accion: 'VERIFY', entidad: 'Elemento', entidadId: elementoId,
        fuente: 'VERIFICACION',
        valoresAntes: { estadoOperativo: elemento.estadoOperativo,
          estadoObsolescencia: elemento.estadoObsolescencia },
        valoresDespues: { estadoOperativo: comando.estadoOperativo,
          estadoObsolescencia: comando.estadoObsolescencia, verificacionId: verificacion.id },
        creadoEn: reloj.fecha,
      }, tx);

      return {
        ...verificacion,
        estadoOperativo: verificacion.estadoOperativo as EstadoOperativo,
        estadoObsolescencia: verificacion.estadoObsolescencia as EstadoObsolescencia,
      };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  private construirFiltro(consulta: ConsultarElementosDto): Prisma.ElementoWhereInput {
    const condiciones: Prisma.ElementoWhereInput[] = [];

    if (consulta.buscar !== undefined) {
      condiciones.push({
        OR: [
          { nombre: { contains: consulta.buscar, mode: 'insensitive' } },
          { placa: { contains: consulta.buscar, mode: 'insensitive' } },
          ...(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(consulta.buscar)
            ? [{ id: consulta.buscar.toLowerCase() }] : []),
        ],
      });
    }

    if (consulta.placa !== undefined) {
      condiciones.push({ placaNormalizada: normalizarPlaca(consulta.placa) ?? undefined });
    }

    if (consulta.ubicacionId !== undefined) {
      condiciones.push({ ubicacionActualId: consulta.ubicacionId });
    }

    if (consulta.aulaId !== undefined) {
      condiciones.push({
        ubicacionActual: { is: { id: consulta.aulaId, tipo: 'AULA' } },
      });
    }

    if (consulta.profesorId !== undefined) {
      condiciones.push({
        asignacionesResponsable: {
          some: { profesorResponsableId: consulta.profesorId, vigenteHasta: null },
        },
      });
    }

    if (consulta.estado !== undefined) {
      const estado = consulta.estado;
      const alternativas: Prisma.ElementoWhereInput[] = [];
      if (Object.values(EstadoAdministrativoPrisma).includes(estado as EstadoAdministrativoPrisma))
        alternativas.push({ estadoAdministrativo: estado as EstadoAdministrativoPrisma });
      if (Object.values(EstadoOperativoPrisma).includes(estado as EstadoOperativoPrisma))
        alternativas.push({ estadoOperativo: estado as EstadoOperativoPrisma });
      if (Object.values(EstadoObsolescenciaPrisma).includes(estado as EstadoObsolescenciaPrisma))
        alternativas.push({ estadoObsolescencia: estado as EstadoObsolescenciaPrisma });
      if (Object.values(EstadoUbicacionPrisma).includes(estado as EstadoUbicacionPrisma))
        alternativas.push({ estadoUbicacion: estado as EstadoUbicacionPrisma });
      if (Object.values(EstadoResponsabilidadPrisma).includes(estado as EstadoResponsabilidadPrisma))
        alternativas.push({ estadoResponsabilidad: estado as EstadoResponsabilidadPrisma });
      condiciones.push({ OR: alternativas });
    }

    return condiciones.length === 0 ? {} : { AND: condiciones };
  }

  private aDetalle(
    elemento: ElementoConUbicacion,
    responsableActual: ElementoDetalle['responsableActual'] = null,
  ): ElementoDetalle {
    return {
      id: elemento.id,
      nombre: elemento.nombre,
      placa: elemento.placa,
      ubicacionActualId: elemento.ubicacionActualId,
      estadoAdministrativo: elemento.estadoAdministrativo as EstadoAdministrativo,
      estadoUbicacion: elemento.estadoUbicacion as EstadoUbicacion,
      estados: {
        administrativo: elemento.estadoAdministrativo as EstadoAdministrativo,
        operativo: elemento.estadoOperativo as EstadoOperativo,
        obsolescencia: elemento.estadoObsolescencia as EstadoObsolescencia,
        ubicacion: elemento.estadoUbicacion as EstadoUbicacion,
        responsabilidad: elemento.estadoResponsabilidad as EstadoResponsabilidad,
      },
      ubicacionActual:
        elemento.ubicacionActual === null
          ? null
          : { id: elemento.ubicacionActual.id, nombre: elemento.ubicacionActual.nombre },
      responsableActual,
    };
  }
}

export interface ListadoElementos {
  readonly items: ReadonlyArray<ElementoResumen>;
  readonly total: number;
  readonly pagina: number;
  readonly tamano: number;
}

export type EventoHistorialElemento = ( 
  | {
      readonly id: string;
      readonly tipo: 'ESTADO';
      readonly registradoEn: Date;
      readonly actorId: string;
      readonly fuente: string;
      readonly fuenteId: string;
      readonly estados: {
        readonly administrativo: EstadoAdministrativo;
        readonly operativo: EstadoOperativo;
        readonly obsolescencia: EstadoObsolescencia;
        readonly ubicacion: EstadoUbicacion;
        readonly responsabilidad: EstadoResponsabilidad;
      };
    }
  | {
      readonly id: string;
      readonly tipo: 'UBICACION';
      readonly registradoEn: Date;
      readonly actorId: string;
      readonly fuente: string;
      readonly fuenteId: string;
      readonly ubicacion: { readonly id: string; readonly nombre: string };
      readonly vigenteHasta: Date | null;
    }
  | {
      readonly id: string;
      readonly tipo: 'RESPONSABILIDAD';
      readonly registradoEn: Date;
      readonly actorId: string;
      readonly fuente: string;
      readonly fuenteId: string;
      readonly estado: EstadoResponsabilidad;
      readonly profesorResponsable: { readonly id: string; readonly nombre: string } | null;
      readonly vigenteHasta: Date | null;
    }
  | {
      readonly id: string;
      readonly tipo: 'MANTENIMIENTO';
      readonly registradoEn: Date;
      readonly creadoEn: Date;
      readonly clase: string;
      readonly descripcion: string;
      readonly responsable: string;
      readonly resultado: string | null;
      readonly estadoOperativoResultante: EstadoOperativo | null;
    }
  | {
      readonly id: string;
      readonly tipo: 'OBSERVACION';
      readonly registradoEn: Date;
      readonly actorId: string;
      readonly texto: string;
      readonly procesoOrigenId: string | null;
    }
  | {
      readonly id: string;
      readonly tipo: 'EVIDENCIA';
      readonly registradoEn: Date;
      readonly actorId: string;
      readonly nombre: string;
      readonly mime: string;
      readonly referenciaAlmacenamiento: string;
      readonly procesoOrigenId: string | null;
      readonly verificacionId: string | null;
    }
  | {
      readonly id: string;
      readonly tipo: 'VERIFICACION';
      readonly registradoEn: Date;
      readonly actorId: string;
      readonly observacion: string | null;
      readonly ubicacion: { readonly id: string; readonly nombre: string };
      readonly procedencia?: { revisorHistorico: string; afectaEstadoVigente: boolean; fechaOriginal?: string; precisionFecha?: 'DIA'; importacionId: string; archivoId: string; versionAdaptador: string | null; hoja: string; fila: number };
    }) & { readonly secuencia: number; readonly fechaRegistro: Date };

export interface ObservacionRegistrada {
  readonly id: string;
  readonly texto: string;
  readonly procesoOrigenId: string | null;
  readonly actorId: string;
  readonly creadoEn: Date;
}

export interface EvidenciaRegistrada {
  readonly id: string;
  readonly referenciaAlmacenamiento: string;
  readonly nombre: string;
  readonly mime: string;
  readonly procesoOrigenId: string | null;
  readonly actorId: string;
  readonly creadoEn: Date;
}

export interface VerificacionRegistrada {
  readonly id: string;
  readonly elementoId: string;
  readonly ubicacionObservadaId: string;
  readonly estadoOperativo: EstadoOperativo;
  readonly estadoObsolescencia: EstadoObsolescencia;
  readonly verificadaEn: Date;
}
