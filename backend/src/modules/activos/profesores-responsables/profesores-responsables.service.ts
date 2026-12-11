import { Injectable, NotFoundException } from '@nestjs/common';
import { AuditService } from '../../../platform/audit/audit.service';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';
import { PrismaService } from '../../../prisma/prisma.service';
import { CreateProfesorResponsableDto, UpdateProfesorResponsableDto } from './dto/profesor-responsable.dto';

export interface ProfesorResponsableResumen { readonly id: string; readonly nombre: string }

@Injectable()
export class ProfesoresResponsablesService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  async listar(): Promise<ReadonlyArray<ProfesorResponsableResumen>> {
    return this.prisma.profesorResponsable.findMany({
      select: { id: true, nombre: true }, orderBy: { nombre: 'asc' },
    });
  }

  async crear(comando: CreateProfesorResponsableDto, usuario?: UsuarioCosmos): Promise<ProfesorResponsableResumen> {
    return this.prisma.$transaction(async (tx) => {
      const creado = await tx.profesorResponsable.create({ data: comando, select: { id: true, nombre: true } });
      if (usuario) await this.audit.registrar({ actorId: usuario.id, accion: 'CREATE', entidad: 'ProfesorResponsable',
        entidadId: creado.id, fuente: 'CATALOGO_PROFESORES', valoresDespues: creado }, tx);
      return creado;
    });
  }

  async actualizar(id: string, comando: UpdateProfesorResponsableDto, usuario?: UsuarioCosmos): Promise<ProfesorResponsableResumen> {
    return this.prisma.$transaction(async (tx) => {
      // Serializa la lectura del valor anterior con las modificaciones concurrentes del catálogo.
      await tx.$queryRaw`SELECT "id" FROM "ProfesorResponsable" WHERE "id" = ${id}::uuid FOR UPDATE`;
      const antes = await tx.profesorResponsable.findUnique({ where: { id }, select: { id: true, nombre: true } });
      if (antes === null) throw new NotFoundException({ codigo: 'PROFESOR_NO_ENCONTRADO' });
      const despues = await tx.profesorResponsable.update({ where: { id }, data: comando, select: { id: true, nombre: true } });
      if (usuario) await this.audit.registrar({ actorId: usuario.id, accion: 'UPDATE', entidad: 'ProfesorResponsable',
        entidadId: id, fuente: 'CATALOGO_PROFESORES', valoresAntes: antes, valoresDespues: despues }, tx);
      return despues;
    });
  }
}
