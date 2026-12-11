import { ActorActualGuard } from '../../platform/auth/actor-actual.guard';
import { cuerpoConActor } from '../../platform/auth/actor-comando';
import { BadRequestException, Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query, UseGuards } from '@nestjs/common';
import { UsuarioActual, RequierePermisos } from '../../platform/auth/auth.decorators';
import type { UsuarioCosmos } from '../../platform/auth/auth.contract';
import { CosmosJwtGuard } from '../../platform/auth/cosmos-jwt.guard';
import { PermisosGuard } from '../../platform/auth/permisos.guard';
import { MovimientosInternosService } from './movimientos-internos.service';

const record = (value: unknown): Record<string, unknown> => { if (!value || typeof value !== 'object' || Array.isArray(value)) throw new BadRequestException({ codigo: 'CUERPO_INVALIDO' }); return value as Record<string, unknown>; };
const text = (value: unknown, field: string): string => { if (typeof value !== 'string' || !value.trim()) throw new BadRequestException({ codigo: 'CAMPO_REQUERIDO', campo: field }); return value.trim(); };
@Controller('movimientos-internos')
@UseGuards(CosmosJwtGuard, PermisosGuard, ActorActualGuard)
export class MovimientosInternosController {
  constructor(private readonly service: MovimientosInternosService) {}
  @Get() @RequierePermisos('INVENTARIO_CONSULTAR') listar(@Query('estado') estado?: any, @Query('origenId') origenId?: string, @Query('destinoId') destinoId?: string, @Query('usuarioPendiente') usuarioPendiente?: string, @UsuarioActual() usuario?: UsuarioCosmos) { return this.service.listar(estado, origenId, destinoId, usuarioPendiente, usuario); }
  @Get(':id') @RequierePermisos('INVENTARIO_CONSULTAR') detalle(@Param('id') id: string, @UsuarioActual() usuario?: UsuarioCosmos) { return this.service.detalle(id, usuario); }
  @Post() @HttpCode(HttpStatus.CREATED) @RequierePermisos('MOVIMIENTO_INICIAR') crear(@Body() body: unknown, @UsuarioActual() usuario?: UsuarioCosmos) { const b = cuerpoConActor(body, usuario); if (!Array.isArray(b.elementos) || !b.elementos.length || b.elementos.length > 100) throw new BadRequestException({ codigo: 'ELEMENTOS_REQUERIDOS' }); return this.service.crear({ destinoId: text(b.destinoId, 'destinoId'), actorId: text(b.actorId, 'actorId'), observacion: typeof b.observacion === 'string' ? b.observacion.trim() : undefined, elementos: b.elementos.map((item) => { const x = record(item); return { elementoId: text(x.elementoId, 'elementoId'), origenId: text(x.origenId, 'origenId') }; }) }, usuario); }
  @Post(':id/confirmaciones') @RequierePermisos('MOVIMIENTO_CONFIRMAR') confirmar(@Param('id') id: string, @Body() body: unknown, @UsuarioActual() usuario?: UsuarioCosmos) { const b = cuerpoConActor(body, usuario); if (typeof b.recibido !== 'boolean') throw new BadRequestException({ codigo: 'RECIBIDO_INVALIDO' }); return this.service.confirmar(id, { detalleId: text(b.detalleId, 'detalleId'), actorId: text(b.actorId, 'actorId'), recibido: b.recibido, observacion: typeof b.observacion === 'string' ? b.observacion.trim() : undefined }, usuario); }
  @Post(':id/novedades/:detalleId/resolver') @RequierePermisos('MOVIMIENTO_RESOLVER') resolver(@Param('id') id: string, @Param('detalleId') detalleId: string, @Body() body: unknown, @UsuarioActual() usuario?: UsuarioCosmos) { const b = cuerpoConActor(body, usuario); return this.service.resolver(id, detalleId, { actorId: text(b.actorId, 'actorId'), decision: typeof b.decision === 'string' ? b.decision.trim() : undefined, ubicacionFinalId: text(b.ubicacionFinalId, 'ubicacionFinalId'), observacion: text(b.observacion, 'observacion') }, usuario); }
}
