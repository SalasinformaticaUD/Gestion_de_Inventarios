import type { Prisma } from '@prisma/client';
import { AuditService } from '../../../platform/audit/audit.service';
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { EstadoOperativo } from '../domain/estados';
import { bloquearElemento } from '../domain/bloquear-elemento';
import { ModuloOrigen, puedeTransicionar, TRANSICIONES_OPERATIVAS } from '../domain/transiciones';
import { ActualizarMantenimientoDto, CrearMantenimientoDto } from './mantenimientos.dto';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';
import { exigirAmbitoEscritura } from '../domain/autorizar-escritura';

@Injectable()
export class MantenimientosService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  /** Solo metadatos de origen; el binario conserva la política de propiedad de Storage. */
  async procedencia(id: string, usuario?: UsuarioCosmos) {
    return this.prisma.$transaction(async (tx) => {
      const mantenimiento = await tx.mantenimiento.findUnique({
        where: { id }, select: { elemento: { select: { ubicacionActualId: true } } },
      });
      if (!mantenimiento) throw new NotFoundException({ codigo: 'MANTENIMIENTO_NO_ENCONTRADO' });
      exigirAmbitoEscritura(usuario, mantenimiento.elemento.ubicacionActualId);
      const origen = await tx.registroImportacion.findFirst({
        where: { consolidadoEn: { not: null }, importacion: { fuente: 'MANTENIMIENTO' },
          resultado: { path: ['mantenimientoId'], equals: id } },
        select: { id: true, hoja: true, fila: true, consolidadoEn: true,
          importacion: { select: { id: true, archivoId: true, fuente: true, versionAdaptador: true } } },
      });
      return { mantenimientoId: id, procedencia: origen === null ? null : {
        registroId: origen.id, importacionId: origen.importacion.id, archivoId: origen.importacion.archivoId,
        fuente: origen.importacion.fuente, versionAdaptador: origen.importacion.versionAdaptador,
        hoja: origen.hoja, fila: origen.fila, consolidadoEn: origen.consolidadoEn,
      } };
    }, { isolationLevel: 'RepeatableRead' });
  }

  async listar(elementoId: string, usuario?: UsuarioCosmos) {
    const elemento = await this.prisma.elemento.findUnique({ where: { id: elementoId }, select: { id: true, ubicacionActualId: true } });
    if (elemento === null) throw new NotFoundException({ codigo: 'ELEMENTO_NO_ENCONTRADO' });
    exigirAmbitoEscritura(usuario, elemento.ubicacionActualId);
    return this.prisma.mantenimiento.findMany({
      where: { elementoId }, orderBy: [{ realizadoEn: 'desc' }, { id: 'desc' }],
      include: { evidencias: { select: { id: true, nombre: true, referenciaAlmacenamiento: true } } },
    });
  }

  async crear(elementoId: string, comando: CrearMantenimientoDto, usuario?: UsuarioCosmos) {
    return this.prisma.$transaction((tx) => this.crearEnTransaccion(elementoId, comando, tx, usuario));
  }

  /** La importación aporta la transacción de la fila; nunca confirma una escritura independiente. */
  async crearEnTransaccion(elementoId: string, comando: CrearMantenimientoDto, tx: Prisma.TransactionClient, usuario?: UsuarioCosmos) {
      const actorId = usuario?.id ?? comando.actorId;
      await bloquearElemento(tx, elementoId);
      const elemento = await tx.elemento.findUnique({
        where: { id: elementoId },
        select: {
          id: true, ubicacionActualId: true, vigenteHasta: true, estadoAdministrativo: true,
          estadoOperativo: true, estadoObsolescencia: true,
          estadoUbicacion: true, estadoResponsabilidad: true,
        },
      });
      if (elemento === null) throw new NotFoundException({ codigo: 'ELEMENTO_NO_ENCONTRADO' });
      exigirAmbitoEscritura(usuario, elemento.ubicacionActualId);
      if (elemento.vigenteHasta !== null || elemento.estadoAdministrativo !== 'VIGENTE') {
        throw new ConflictException({ codigo: 'ELEMENTO_NO_VIGENTE' });
      }
      const nuevoEstado = comando.estadoOperativoResultante;
      if (nuevoEstado !== undefined && nuevoEstado !== elemento.estadoOperativo &&
          !puedeTransicionar(TRANSICIONES_OPERATIVAS, elemento.estadoOperativo as EstadoOperativo, nuevoEstado, ModuloOrigen.MANTENIMIENTO)) {
        throw new ConflictException({ codigo: 'TRANSICION_OPERATIVA_NO_PERMITIDA' });
      }
      if (comando.evidenciaIds.length > 0) {
        const evidencias = await tx.evidencia.findMany({
          where: {
            id: { in: [...comando.evidenciaIds] }, elementoId,
            mantenimientoId: null, verificacionId: null,
          }, select: { id: true },
        });
        if (evidencias.length !== comando.evidenciaIds.length) {
          throw new ConflictException({ codigo: 'EVIDENCIA_NO_DISPONIBLE' });
        }
      }
      const mantenimiento = await tx.mantenimiento.create({
        data: {
          elementoId, tipo: comando.tipo, descripcion: comando.descripcion,
          responsable: comando.responsable, resultado: comando.resultado,
          realizadoEn: comando.realizadoEn,
          estadoOperativoResultante: nuevoEstado,
          evidencias: comando.evidenciaIds.length === 0 ? undefined : {
            connect: comando.evidenciaIds.map((id) => ({ id })),
          },
        },
      });
      if (nuevoEstado !== undefined && nuevoEstado !== elemento.estadoOperativo) {
        await tx.elemento.update({
          where: { id: elementoId },
          data: {
            estadoOperativo: nuevoEstado,
            estadosHistoricos: { create: {
              estadoAdministrativo: elemento.estadoAdministrativo,
              estadoOperativo: nuevoEstado,
              estadoObsolescencia: elemento.estadoObsolescencia,
              estadoUbicacion: elemento.estadoUbicacion,
              estadoResponsabilidad: elemento.estadoResponsabilidad,
              fuente: 'MANTENIMIENTO', fuenteId: mantenimiento.id, actorId,
            } },
          },
        });
      }
      await this.audit.registrar({ actorId, accion: 'CREATE', entidad: 'Mantenimiento',
        entidadId: mantenimiento.id, fuente: 'MANTENIMIENTO', valoresDespues: mantenimiento }, tx);
      return mantenimiento;
  }

  async actualizar(id: string, comando: ActualizarMantenimientoDto, usuario?: UsuarioCosmos) {
    return this.prisma.$transaction(async (tx) => {
      const mantenimiento = await tx.mantenimiento.findUnique({ where: { id }, select: { elementoId: true } });
      if (mantenimiento === null) throw new NotFoundException({ codigo: 'MANTENIMIENTO_NO_ENCONTRADO' });
      await bloquearElemento(tx, mantenimiento.elementoId);
      const elemento = await tx.elemento.findUnique({ where: { id: mantenimiento.elementoId }, select: { ubicacionActualId: true } });
      if (elemento === null) throw new NotFoundException({ codigo: 'ELEMENTO_NO_ENCONTRADO' });
      exigirAmbitoEscritura(usuario, elemento.ubicacionActualId);
      const antes = await tx.mantenimiento.findUniqueOrThrow({ where: { id } });
      const despues = await tx.mantenimiento.update({ where: { id }, data: comando });
      if (usuario) await this.audit.registrar({ actorId: usuario.id, accion: 'UPDATE', entidad: 'Mantenimiento',
        entidadId: id, fuente: 'MANTENIMIENTO', valoresAntes: antes, valoresDespues: despues }, tx);
      return despues;
    });
  }
}
