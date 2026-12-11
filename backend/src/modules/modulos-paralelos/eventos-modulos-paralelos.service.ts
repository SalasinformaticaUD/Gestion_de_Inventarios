import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AlertasService } from '../../platform/alertas/alertas.service';
import { AuditAction, AuditService } from '../../platform/audit/audit.service';
import { NotificacionesService } from '../../platform/notificaciones/notificaciones.service';
import { CosmosAsignacionesService } from '../../platform/auth/cosmos-asignaciones.service';

@Injectable()
export class EventosModulosParalelosService {
  private readonly logger = new Logger(EventosModulosParalelosService.name);

  constructor(
    private readonly audit: AuditService,
    private readonly alertas: AlertasService,
    private readonly notificaciones: NotificacionesService,
    private readonly asignaciones: CosmosAsignacionesService,
  ) {}

  async auditar(
    tx: Prisma.TransactionClient, actorId: string, accion: AuditAction,
    entidad: string, entidadId: string, despues: unknown, antes?: unknown,
  ): Promise<void> {
    await this.audit.registrar({ actorId, accion, entidad, entidadId, fuente: 'MODULOS_PARALELOS', valoresAntes: antes, valoresDespues: despues }, tx);
  }

  async novedadMovimiento(tx: Prisma.TransactionClient, movimientoId: string, detalleId: string, origenId: string, actorId: string, observacion: string): Promise<void> {
    await this.alertas.publicar({
      clave: `movimiento:${movimientoId}:detalle:${detalleId}:novedad`, tipo: 'NOVEDAD_TRASLADO', severidad: 'MEDIA',
      recursoTipo: 'MovimientoInternoDetalle', recursoId: detalleId, ambito: origenId,
      detalle: { movimientoId, observacion },
    }, tx);
    await this.auditar(tx, actorId, 'CONFIRM', 'MovimientoInternoDetalle', detalleId, { movimientoId, estado: 'CON_NOVEDAD' });
  }

  async resolverNovedadMovimiento(tx: Prisma.TransactionClient, movimientoId: string, detalleId: string, actorId: string): Promise<void> {
    await this.alertas.resolver(`movimiento:${movimientoId}:detalle:${detalleId}:novedad`, actorId, tx);
    await this.auditar(tx, actorId, 'RESOLVE', 'MovimientoInternoDetalle', detalleId, { movimientoId, estado: 'RESUELTO' });
  }

  /** Se ejecuta después del commit; una falla de Cosmos no revierte inventario. */
  async notificarMovimiento(input: { readonly eventoClave: string; readonly tipo: string; readonly enlace: string; readonly actorId: string; readonly origenes: readonly string[]; readonly destinoId: string }): Promise<void> {
    const asignados = await this.asignaciones.usuariosAsignados({ aulas: [...new Set([...input.origenes, input.destinoId])] });
    await this.publicarADestinatarios(input.eventoClave, input.tipo, input.enlace, [input.actorId, ...asignados]);
  }

  /** Notifica eventos de bodega y entregas según el ámbito de bodega en Cosmos. */
  async notificarBodega(input: { readonly eventoClave: string; readonly tipo: string; readonly enlace: string; readonly actorId: string; readonly bodegaId?: string }): Promise<void> {
    const asignados = await this.asignaciones.usuariosAsignados({ bodegas: [input.bodegaId ?? 'BODEGA'] });
    await this.publicarADestinatarios(input.eventoClave, input.tipo, input.enlace, [input.actorId, ...asignados]);
  }

  private async publicarADestinatarios(eventoClave: string, tipo: string, enlace: string, usuarios: readonly string[]): Promise<void> {
    const destinatarios = [...new Set(usuarios)];
    await Promise.all(destinatarios.map(async (destinatarioId) => {
      try {
        await this.notificaciones.publicar({
          eventoClave: `${eventoClave}:usuario:${destinatarioId}`,
          tipo, enlace, destinatarioId,
        });
      } catch (error) {
        this.logger.warn(`No fue posible notificar a ${destinatarioId}: ${error instanceof Error ? error.message : 'error desconocido'}`);
      }
    }));
  }
}
