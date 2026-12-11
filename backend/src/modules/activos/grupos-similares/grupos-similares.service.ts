import { AuditService } from '../../../platform/audit/audit.service';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';
import { exigirAmbitoEscritura } from '../domain/autorizar-escritura';
import { bloquearElementos } from '../domain/bloquear-elemento';
import { grupoVisible } from './visibilidad-grupos';

export interface FotografiaGrupoEntrada {
  readonly referenciaAlmacenamiento: string;
  readonly nombre: string;
  readonly mime: string;
  readonly actorId: string;
}

@Injectable()
export class GruposSimilaresService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  async listar(buscar: string | undefined, pagina: number, tamano: number, usuario: UsuarioCosmos) {
    const where = { ...grupoVisible(usuario), ...(buscar ? { nombre: { contains: buscar, mode: 'insensitive' as const } } : {}) };
    return this.prisma.$transaction(async (tx) => {
      const items = await tx.grupoElementosSimilares.findMany({ where, skip: (pagina - 1) * tamano, take: tamano,
        orderBy: [{ nombre: 'asc' }, { id: 'asc' }],
        select: { id: true, nombre: true, creadoEn: true, _count: { select: { elementos: true } } } });
      const total = await tx.grupoElementosSimilares.count({ where });
      return { items: items.map(({ _count, ...grupo }) => ({ ...grupo, elementosTotal: _count.elementos })), total, pagina, tamano };
    }, { isolationLevel: 'RepeatableRead' });
  }

  async crear(nombre: string, elementoIds: ReadonlyArray<string>, usuario?: UsuarioCosmos) {
    return this.prisma.$transaction(async (tx) => {
      await bloquearElementos(tx, elementoIds);
      const elementos = await tx.elemento.findMany({
        where: { id: { in: [...elementoIds] }, vigenteHasta: null },
        select: { id: true, ubicacionActualId: true, grupoElementosSimilaresId: true },
      });
      if (elementos.length !== elementoIds.length) {
        throw new NotFoundException({ codigo: 'ELEMENTO_NO_ENCONTRADO' });
      }
      for (const elemento of elementos) exigirAmbitoEscritura(usuario, elemento.ubicacionActualId);
      if (elementos.some((elemento) => elemento.grupoElementosSimilaresId !== null)) {
        throw new ConflictException({ codigo: 'ELEMENTO_YA_TIENE_GRUPO' });
      }
      const grupo = await tx.grupoElementosSimilares.create({
        data: { nombre },
        select: { id: true, nombre: true, creadoEn: true, elementos: { select: { id: true } } },
      });
      const actualizados = await tx.elemento.updateMany({
        where: { id: { in: [...elementoIds] }, grupoElementosSimilaresId: null, vigenteHasta: null },
        data: { grupoElementosSimilaresId: grupo.id },
      });
      if (actualizados.count !== elementoIds.length) {
        throw new ConflictException({ codigo: 'ELEMENTO_YA_TIENE_GRUPO' });
      }
      if (usuario) await this.audit.registrar({ actorId: usuario.id, accion: 'CREATE', entidad: 'GrupoElementosSimilares', entidadId: grupo.id, fuente: 'NUCLEO_ACTIVOS', valoresDespues: { nombre, elementoIds } }, tx);
      return { ...grupo, elementos: elementoIds.map((id) => ({ id })) };
    });
  }

  async agregarFotografia(id: string, entrada: FotografiaGrupoEntrada, usuario?: UsuarioCosmos) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(entrada.referenciaAlmacenamiento)) {
      throw new BadRequestException({ codigo: 'REFERENCIA_FOTOGRAFIA_INVALIDA' });
    }
    return this.prisma.$transaction(async (tx) => {
      const ids = await tx.elemento.findMany({ where: { grupoElementosSimilaresId: id }, select: { id: true } });
      await bloquearElementos(tx, ids.map((elemento) => elemento.id));
      const grupo = await tx.grupoElementosSimilares.findUnique({ where: { id },
        select: { id: true, elementos: { select: { ubicacionActualId: true } } } });
      if (grupo === null) throw new NotFoundException({ codigo: 'GRUPO_NO_ENCONTRADO' });
      if (grupo.elementos.length === 0) exigirAmbitoEscritura(usuario, null);
      for (const elemento of grupo.elementos) exigirAmbitoEscritura(usuario, elemento.ubicacionActualId);
      const archivo = await tx.archivoAlmacenado.findFirst({
        where: { id: entrada.referenciaAlmacenamiento, tipo: 'FOTOGRAFIA',
          ...(usuario && !usuario.administrador ? { autorId: usuario.id } : {}) },
        select: { id: true, nombreOriginal: true, mime: true },
      });
      if (archivo === null) throw new NotFoundException({ codigo: 'FOTOGRAFIA_ALMACENADA_NO_ENCONTRADA' });
      if (!archivo.mime.startsWith('image/') || archivo.nombreOriginal !== entrada.nombre || archivo.mime !== entrada.mime) {
        throw new BadRequestException({ codigo: 'METADATOS_FOTOGRAFIA_INCONGRUENTES' });
      }
      const fotografia = await tx.fotografia.upsert({
        where: { grupoElementosSimilaresId_archivoAlmacenadoId: {
          grupoElementosSimilaresId: id, archivoAlmacenadoId: archivo.id,
        } },
        create: { grupoElementosSimilaresId: id, referenciaAlmacenamiento: archivo.id,
          archivoAlmacenadoId: archivo.id, nombre: archivo.nombreOriginal, mime: archivo.mime, actorId: entrada.actorId },
        update: {},
        select: {
          id: true, grupoElementosSimilaresId: true, referenciaAlmacenamiento: true,
          nombre: true, mime: true, actorId: true, creadaEn: true,
        },
      });
      await this.audit.registrar({ actorId: usuario?.id ?? entrada.actorId, accion: 'UPDATE', entidad: 'GrupoElementosSimilares', entidadId: id, fuente: 'NUCLEO_ACTIVOS', valoresDespues: { operacion: 'ASOCIAR_FOTOGRAFIA', fotografiaId: fotografia.id, archivoId: archivo.id } }, tx);
      return fotografia;
    });
  }
}
