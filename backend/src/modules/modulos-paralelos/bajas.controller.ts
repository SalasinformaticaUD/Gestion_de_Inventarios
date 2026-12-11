import { actorOpcional } from '../../platform/auth/actor-comando';
import { BadRequestException, Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query, UseGuards } from '@nestjs/common';
import { RequierePermisos, UsuarioActual } from '../../platform/auth/auth.decorators';
import type { UsuarioCosmos } from '../../platform/auth/auth.contract';
import { CosmosJwtGuard } from '../../platform/auth/cosmos-jwt.guard';
import { PermisosGuard } from '../../platform/auth/permisos.guard';
import { AdministradorGlobalGuard } from '../../platform/auth/administrador-global.guard';
import { BajasService } from './bajas.service';

const rec = (x: unknown): Record<string, unknown> => {
  if (!x || typeof x !== 'object' || Array.isArray(x)) throw new BadRequestException({ codigo: 'CUERPO_INVALIDO' });
  return x as Record<string, unknown>;
};
const txt = (x: unknown, f: string): string => {
  if (typeof x !== 'string' || !x.trim()) throw new BadRequestException({ codigo: 'CAMPO_REQUERIDO', campo: f });
  return x.trim();
};

@Controller('bajas')
@UseGuards(CosmosJwtGuard, PermisosGuard, AdministradorGlobalGuard)
export class BajasController {
  constructor(private readonly service: BajasService) {}

  @Get()
  @RequierePermisos('INVENTARIO_CONSULTAR')
  listar(@Query('estado') estado?: any, @Query('desde') desde?: string, @Query('hasta') hasta?: string) {
    const d = desde ? new Date(desde) : undefined;
    const h = hasta ? new Date(hasta) : undefined;
    if ((d && Number.isNaN(d.getTime())) || (h && Number.isNaN(h.getTime()))) throw new BadRequestException({ codigo: 'FECHA_INVALIDA' });
    return this.service.listar(estado, d, h);
  }

  @Get(':id')
  @RequierePermisos('INVENTARIO_CONSULTAR')
  detalle(@Param('id') id: string) { return this.service.detalle(id); }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequierePermisos('BAJA_APLICAR')
  crear(@Body() x: unknown, @UsuarioActual() usuario?: UsuarioCosmos) {
    const b = rec(x);
    if (!Array.isArray(b.elementoIds) || b.elementoIds.length > 100 || b.elementoIds.some((id) => typeof id !== 'string')) throw new BadRequestException({ codigo: 'ELEMENTOS_REQUERIDOS' });
    return this.service.crear(b.elementoIds as string[], txt(b.motivo, 'motivo'), usuario?.id ?? txt(b.actorId, 'actorId'), typeof b.observacion === 'string' ? b.observacion.trim() : undefined);
  }

  @Post(':id/generar-documento')
  @RequierePermisos('DOCUMENTO_BAJA_GENERAR')
  generar(@Param('id') id: string, @UsuarioActual() usuario?: UsuarioCosmos) { return this.service.generarDocumento(id, usuario?.id); }

  @Post(':id/evidencias')
  @RequierePermisos('BAJA_APLICAR')
  evidencia(@Param('id') id: string, @Body() x: unknown, @UsuarioActual() usuario?: UsuarioCosmos) { return this.service.adjuntarEvidencia(id, txt(rec(x).evidenciaId, 'evidenciaId'), actorOpcional(x, usuario)); }

  @Post(':id/aplicar')
  @RequierePermisos('BAJA_APLICAR')
  aplicar(@Param('id') id: string, @Body() x: unknown, @UsuarioActual() usuario?: UsuarioCosmos) {
    return this.service.aplicar(id, usuario?.id ?? txt(rec(x).actorId, 'actorId'));
  }
}
