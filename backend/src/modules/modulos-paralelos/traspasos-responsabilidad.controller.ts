import { actorOpcional } from '../../platform/auth/actor-comando';
import { BadRequestException, Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query, UseGuards } from '@nestjs/common';
import { RequierePermisos, UsuarioActual } from '../../platform/auth/auth.decorators';
import type { UsuarioCosmos } from '../../platform/auth/auth.contract';
import { CosmosJwtGuard } from '../../platform/auth/cosmos-jwt.guard';
import { PermisosGuard } from '../../platform/auth/permisos.guard';
import { AdministradorGlobalGuard } from '../../platform/auth/administrador-global.guard';
import { TraspasosResponsabilidadService } from './traspasos-responsabilidad.service';
const body = (value: unknown): Record<string, unknown> => { if (!value || typeof value !== 'object' || Array.isArray(value)) throw new BadRequestException({ codigo: 'CUERPO_INVALIDO' }); return value as Record<string, unknown>; };
const text = (value: unknown, field: string) => { if (typeof value !== 'string' || !value.trim()) throw new BadRequestException({ codigo: 'CAMPO_REQUERIDO', campo: field }); return value.trim(); };
@Controller('traspasos-responsabilidad')
@UseGuards(CosmosJwtGuard, PermisosGuard, AdministradorGlobalGuard)
export class TraspasosResponsabilidadController {
  constructor(private readonly service: TraspasosResponsabilidadService) {}
  @Get() @RequierePermisos('INVENTARIO_PROFESOR_GESTIONAR') listar(@Query('estado') estado?: any, @Query('profesorId') profesorId?: string) { return this.service.listar(estado, profesorId); }
  @Get(':id') @RequierePermisos('INVENTARIO_PROFESOR_GESTIONAR') detalle(@Param('id') id: string) { return this.service.detalle(id); }
  @Post() @HttpCode(HttpStatus.CREATED) @RequierePermisos('TRASPASO_APLICAR') crear(@Body() value: unknown, @UsuarioActual() usuario?: UsuarioCosmos) { const b = body(value); if (!Array.isArray(b.elementoIds) || !b.elementoIds.length || b.elementoIds.length > 100 || b.elementoIds.some((id) => typeof id !== 'string')) throw new BadRequestException({ codigo: 'ELEMENTOS_REQUERIDOS' }); return this.service.crear({ profesorEntregaId: text(b.profesorEntregaId, 'profesorEntregaId'), profesorRecibeId: text(b.profesorRecibeId, 'profesorRecibeId'), elementoIds: b.elementoIds as string[], actorId: usuario?.id ?? text(b.actorId, 'actorId'), observacion: typeof b.observacion === 'string' ? b.observacion.trim() : undefined }); }
  @Post(':id/generar-documento') @RequierePermisos('DOCUMENTO_TRASPASO_GENERAR') generar(@Param('id') id: string, @UsuarioActual() usuario?: UsuarioCosmos) { return this.service.generarDocumento(id, usuario?.id); }
  @Post(':id/documento-firmado') @RequierePermisos('TRASPASO_APLICAR') adjuntar(@Param('id') id: string, @Body() value: unknown, @UsuarioActual() usuario?: UsuarioCosmos) { const b = body(value); const fecha = new Date(text(b.fechaEfectivaFirmada, 'fechaEfectivaFirmada')); if (Number.isNaN(fecha.getTime())) throw new BadRequestException({ codigo: 'FECHA_INVALIDA' }); return this.service.adjuntarEvidencia(id, text(b.evidenciaId, 'evidenciaId'), fecha, actorOpcional(value, usuario)); }
  @Post(':id/aplicar') @RequierePermisos('TRASPASO_APLICAR') aplicar(@Param('id') id: string, @Body() value: unknown, @UsuarioActual() usuario?: UsuarioCosmos) { return this.service.aplicar(id, usuario?.id ?? text(body(value).actorId, 'actorId')); }
}
