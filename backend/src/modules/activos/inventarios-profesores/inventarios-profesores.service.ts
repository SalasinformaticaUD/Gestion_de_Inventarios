import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { normalizarPlaca } from '../domain/normalizar-placa';
import { PrismaService } from '../../../prisma/prisma.service';
import { AuditService } from '../../../platform/audit/audit.service';
import { CreateInventarioProfesorDto } from './dto/inventario-profesor.dto';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';

export interface InventarioProfesorResumen { readonly id: string; readonly profesorResponsableId: string; readonly version: number; readonly referenciaArchivo: string; readonly fechaFuente: Date; readonly fechaCarga: Date; readonly autorId: string; readonly vigenteHasta: Date | null }
export interface FilaInventarioResultado { readonly id: string; readonly numeroFila: number; readonly placa: string | null; readonly placaNormalizada: string | null; readonly descripcionLiteral: string }

@Injectable()
export class InventariosProfesoresService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  async registrar(comando: CreateInventarioProfesorDto, usuario?: UsuarioCosmos): Promise<InventarioProfesorResumen> {
    return this.prisma.$transaction((tx) => this.registrarEnTransaccion(comando, tx, usuario));
  }

  async registrarEnTransaccion(comando: CreateInventarioProfesorDto, tx: Prisma.TransactionClient, usuario?: UsuarioCosmos): Promise<InventarioProfesorResumen> {
      // Serializa las versiones del mismo profesor antes de consultar la última instantánea.
      const [profesor] = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "ProfesorResponsable"
        WHERE id = ${comando.profesorResponsableId}::uuid FOR UPDATE`;
      if (profesor === undefined) throw new NotFoundException({ codigo: 'PROFESOR_NO_ENCONTRADO' });
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(comando.referenciaArchivo)) {
        throw new BadRequestException({ codigo: 'REFERENCIA_ARCHIVO_INVALIDA' });
      }
      const archivo = await tx.archivoAlmacenado.findFirst({ where: { id: comando.referenciaArchivo, tipo: 'IMPORTACION',
        ...(usuario?.administrador ? {} : { autorId: comando.actorId }) }, select: { id: true } });
      if (archivo === null) throw new NotFoundException({ codigo: 'ARCHIVO_IMPORTACION_NO_ENCONTRADO' });
      const ultimo = await tx.inventarioProfesor.findFirst({ where: { profesorResponsableId: profesor.id }, orderBy: { version: 'desc' }, select: { id: true, version: true, vigenteHasta: true, fechaCarga: true } });
      const ahora = new Date(Math.max(Date.now(), ultimo ? ultimo.fechaCarga.getTime() + 1 : 0));
      if (ultimo?.vigenteHasta === null) await tx.inventarioProfesor.update({ where: { id: ultimo.id }, data: { vigenteHasta: ahora } });
      const creado = await tx.inventarioProfesor.create({
        data: {
          profesorResponsableId: profesor.id,
          version: (ultimo?.version ?? 0) + 1,
          referenciaArchivo: comando.referenciaArchivo,
          archivoOriginalId: archivo.id,
          fechaFuente: comando.fechaFuente,
          fechaCarga: ahora,
          autorId: comando.actorId,
          filas: { create: comando.filas.map((fila) => ({ numeroFila: fila.numeroFila, placa: fila.placa ?? null, placaNormalizada: normalizarPlaca(fila.placa), descripcionLiteral: fila.descripcionLiteral, datosFuente: fila.datosFuente as Prisma.InputJsonObject | undefined })) },
        },
        select: { id: true, profesorResponsableId: true, version: true, referenciaArchivo: true, fechaFuente: true, fechaCarga: true, autorId: true, vigenteHasta: true },
      });
      await this.audit.registrar({ actorId: comando.actorId, accion: 'IMPORT', entidad: 'InventarioProfesor', entidadId: creado.id, fuente: 'inventarios-profesores', valoresAntes: ultimo === null ? undefined : { versionAnteriorId: ultimo.id, versionAnterior: ultimo.version }, valoresDespues: { profesorResponsableId: profesor.id, version: creado.version, archivoOriginalId: archivo.id, fechaFuente: comando.fechaFuente, fechaCarga: creado.fechaCarga, filas: comando.filas.length } }, tx);
      return creado;
  }

  async listarPorProfesor(profesorId: string): Promise<ReadonlyArray<InventarioProfesorResumen>> {
    const profesor = await this.prisma.profesorResponsable.findUnique({ where: { id: profesorId }, select: { id: true } });
    if (profesor === null) throw new NotFoundException({ codigo: 'PROFESOR_NO_ENCONTRADO' });
    return this.prisma.inventarioProfesor.findMany({ where: { profesorResponsableId: profesor.id }, orderBy: { version: 'desc' }, select: { id: true, profesorResponsableId: true, version: true, referenciaArchivo: true, fechaFuente: true, fechaCarga: true, autorId: true, vigenteHasta: true } });
  }

  async detalle(id: string): Promise<InventarioProfesorResumen> {
    const inventario = await this.prisma.inventarioProfesor.findUnique({ where: { id }, select: { id: true, profesorResponsableId: true, version: true, referenciaArchivo: true, fechaFuente: true, fechaCarga: true, autorId: true, vigenteHasta: true } });
    if (inventario === null) throw new NotFoundException({ codigo: 'INVENTARIO_NO_ENCONTRADO' });
    return inventario;
  }

  async filas(id: string): Promise<ReadonlyArray<FilaInventarioResultado>> {
    await this.detalle(id);
    return this.prisma.filaInventarioProfesor.findMany({ where: { inventarioProfesorId: id }, orderBy: { numeroFila: 'asc' }, select: { id: true, numeroFila: true, placa: true, placaNormalizada: true, descripcionLiteral: true } });
  }

  async buscarPlaca(placa: string) {
    const placaNormalizada = normalizarPlaca(placa);
    if (placaNormalizada === null) return [];
    return this.prisma.filaInventarioProfesor.findMany({ where: { placaNormalizada, inventarioProfesor: { vigenteHasta: null } }, orderBy: [{ inventarioProfesorId: 'asc' }, { numeroFila: 'asc' }], select: { id: true, inventarioProfesorId: true, numeroFila: true, placa: true, placaNormalizada: true, descripcionLiteral: true, inventarioProfesor: { select: { version: true, fechaFuente: true, profesorResponsable: { select: { id: true, nombre: true } } } } } });
  }
}
