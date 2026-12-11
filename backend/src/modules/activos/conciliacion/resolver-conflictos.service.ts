import { randomUUID } from 'node:crypto';
import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { AuditService } from '../../../platform/audit/audit.service';
import { AlertasService } from '../../../platform/alertas/alertas.service';
import { ACTIVOS_API, EstadoResponsabilidad } from '../contracts/activos-api';
import type { ActivosApi } from '../contracts/activos-api';
import { bloquearElemento } from '../domain/bloquear-elemento';

export interface ResolverConflictoCmd {
  readonly profesorResponsableId: string;
  readonly justificacion: string;
  readonly actorId: string;
}

@Injectable()
export class ResolverConflictosService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(ACTIVOS_API) private readonly activos: ActivosApi,
    private readonly audit: AuditService,
    private readonly alertas: AlertasService,
  ) {}

  async resolver(elementoId: string, comando: ResolverConflictoCmd) {
    if (!comando.profesorResponsableId.trim() || !comando.justificacion.trim() || !comando.actorId.trim()) {
      throw new BadRequestException({ codigo: 'RESOLUCION_INVALIDA' });
    }
    return this.prisma.$transaction(async (tx) => {
      await bloquearElemento(tx, elementoId);
      const [elemento] = await this.activos.detallesPorIds([elementoId], tx);
      if (!elemento) throw new NotFoundException({ codigo: 'ELEMENTO_NO_ENCONTRADO' });
      const conflictoTemporal = await tx.alertaCondicion.findUnique({
        where: { clave: `conciliacion:${elementoId}:CONFLICTO_TEMPORAL` },
        select: { estado: true },
      });
      if (elemento.estadoAdministrativo !== 'VIGENTE' ||
          (![EstadoResponsabilidad.PENDIENTE, EstadoResponsabilidad.INCONSISTENCIA].includes(elemento.estados.responsabilidad) &&
            conflictoTemporal?.estado !== 'ABIERTA')) {
        throw new ConflictException({ codigo: 'CONFLICTO_NO_PENDIENTE' });
      }
      const fuenteId = randomUUID();
      await this.activos.cambiarResponsabilidad({
        elementoId, profesorResponsableDestinoId: comando.profesorResponsableId,
        estadoResponsabilidad: EstadoResponsabilidad.CONFIRMADO,
        fuente: 'RESOLUCION_MANUAL', fuenteId, actorId: comando.actorId,
      }, tx);
      await this.audit.registrar({
        actorId: comando.actorId, accion: 'RESOLVE', entidad: 'Conciliacion', entidadId: elementoId,
        fuente: 'RESOLUCION_MANUAL',
        valoresAntes: { estado: elemento.estados.responsabilidad,
          profesorResponsableId: elemento.responsableActual?.id ?? null },
        valoresDespues: { estado: EstadoResponsabilidad.CONFIRMADO,
          profesorResponsableId: comando.profesorResponsableId,
          justificacion: comando.justificacion.trim(), fuenteId },
      }, tx);
      await this.alertas.sincronizarConciliacion(elementoId, null, 'GLOBAL',
        { reglaAplicada: 'RESOLUCION_MANUAL' }, comando.actorId, tx);
      return { elementoId, estado: EstadoResponsabilidad.CONFIRMADO,
        profesorResponsableId: comando.profesorResponsableId, justificacion: comando.justificacion.trim(), fuenteId };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }
}
