import { ConflictException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { AuditService } from '../../../platform/audit/audit.service';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';
import { Prisma, TipoUbicacion } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { CreateUbicacionDto, UpdateUbicacionDto } from './dto/ubicacion.dto';

export interface UbicacionRegistrada {
  readonly id: string;
  readonly nombre: string;
  readonly tipo: TipoUbicacion;
  readonly vigenteDesde: Date;
  readonly vigenteHasta: Date | null;
}

@Injectable()
export class UbicacionesService {
  constructor(private readonly prisma: PrismaService, private readonly audit?: AuditService) {}

  async listar(pagina = 1, tamano = 25, aulasPermitidas?: ReadonlyArray<string>): Promise<{ items: ReadonlyArray<UbicacionRegistrada>; total: number; pagina: number; tamano: number }> {
    const where = { vigenteHasta: null, ...(aulasPermitidas === undefined ? {} : { id: { in: [...aulasPermitidas] } }) };
    const [items, total] = await this.prisma.$transaction([this.prisma.ubicacion.findMany({
      where,
      select: { id: true, nombre: true, tipo: true, vigenteDesde: true, vigenteHasta: true },
      orderBy: [{ tipo: 'asc' }, { nombre: 'asc' }, { id: 'asc' }],
      skip: (pagina - 1) * tamano, take: tamano,
    }), this.prisma.ubicacion.count({ where })]);
    return { items, total, pagina, tamano };
  }

  async crear(comando: CreateUbicacionDto, usuario?: UsuarioCosmos): Promise<UbicacionRegistrada> {
    if (usuario && !this.audit) throw new ServiceUnavailableException({ codigo: 'AUDITORIA_NO_CONFIGURADA' });
    return this.prisma.$transaction(async (tx) => {
    const creada = await tx.ubicacion.create({
      data: { nombre: comando.nombre, tipo: comando.tipo },
      select: { id: true, nombre: true, tipo: true, vigenteDesde: true, vigenteHasta: true },
    });
    if (usuario) await this.audit!.registrar({ actorId: usuario.id, accion: 'CREATE', entidad: 'Ubicacion',
      entidadId: creada.id, fuente: 'CATALOGO_UBICACIONES', valoresDespues: { nombre: creada.nombre, tipo: creada.tipo } }, tx);
    return creada;
    });
  }

  async actualizar(id: string, comando: UpdateUbicacionDto, usuario?: UsuarioCosmos): Promise<UbicacionRegistrada> {
    if (usuario && !this.audit) throw new ServiceUnavailableException({ codigo: 'AUDITORIA_NO_CONFIGURADA' });
    return this.prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Ubicacion" WHERE id = ${id}::uuid FOR UPDATE`;
    const existente = await tx.ubicacion.findFirst({
      where: { id, vigenteHasta: null },
      select: { id: true, nombre: true, tipo: true },
    });
    if (existente === null) {
      throw new NotFoundException({ codigo: 'UBICACION_NO_ENCONTRADA' });
    }
    if (comando.tipo !== undefined && comando.tipo !== existente.tipo && await this.tieneUso(tx, existente.id)) {
      throw new ConflictException({ codigo: 'UBICACION_TIPO_CON_REFERENCIAS',
        message: 'La ubicación tiene referencias de negocio y debe conservar su tipo. Puede cambiar únicamente el nombre.' });
    }
    const actualizada = await tx.ubicacion.update({
      where: { id: existente.id },
      data: comando,
      select: { id: true, nombre: true, tipo: true, vigenteDesde: true, vigenteHasta: true },
    });
    if (usuario) await this.audit!.registrar({ actorId: usuario.id, accion: 'UPDATE', entidad: 'Ubicacion',
      entidadId: id, fuente: 'CATALOGO_UBICACIONES', valoresAntes: { nombre: existente.nombre, tipo: existente.tipo },
      valoresDespues: { nombre: actualizada.nombre, tipo: actualizada.tipo } }, tx);
    return actualizada;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  /** Sin filtros de vigencia/estado: el uso histórico y las solicitudes pendientes también cuentan. */
  private async tieneUso(tx: Prisma.TransactionClient, id: string): Promise<boolean> {
    if (await tx.ubicacion.findFirst({ where: { id, OR: [
      { elementosActuales: { some: {} } }, { asignacionesUbicacion: { some: {} } },
      { verificaciones: { some: {} } }, { antecedentesLai: { some: {} } }, { movimientosDestino: { some: {} } },
      { movimientosOrigen: { some: {} } }, { movimientosFinal: { some: {} } },
    ] }, select: { id: true } })) return true;
    // UUID en JSON puede provenir en mayúsculas: comparar su representación canónica.
    const [documental] = await tx.$queryRaw<{ enUso: boolean }[]>`
      SELECT (
        EXISTS (SELECT 1 FROM "Trabajo" t WHERE
          (t."tipo" IN ('LAI_GENERAR', 'DOCUMENTO_GENERAR') AND lower(t."parametros" #>> '{solicitud,aulaId}') = ${id.toLowerCase()})
          OR (t."tipo" = 'HOJAS_VIDA_AULA_GENERAR' AND lower(t."parametros" ->> 'aulaId') = ${id.toLowerCase()}))
        OR EXISTS (SELECT 1 FROM "GeneracionDocumento" g WHERE
          lower(g."filtros" ->> 'aulaId') = ${id.toLowerCase()}
          OR EXISTS (SELECT 1 FROM jsonb_array_elements_text(
            CASE WHEN jsonb_typeof(g."ambitos" -> 'aulas') = 'array' THEN g."ambitos" -> 'aulas' ELSE '[]'::jsonb END
          ) AS a(valor) WHERE lower(a.valor) = ${id.toLowerCase()}))
        OR EXISTS (SELECT 1 FROM "GeneracionLai" g WHERE
          lower(g."instantanea" #>> '{previsualizacion,aulaId}') = ${id.toLowerCase()})
      ) AS "enUso"
    `;
    return documental.enUso;
  }
}
