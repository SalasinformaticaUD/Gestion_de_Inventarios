import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { CosmosJwtGuard } from '../../../platform/auth/cosmos-jwt.guard';
import { PermisosGuard } from '../../../platform/auth/permisos.guard';
import { RequierePermisos, UsuarioActual } from '../../../platform/auth/auth.decorators';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';
import { cuerpoConActor } from '../domain/autorizar-escritura';
import { MantenimientosService } from './mantenimientos.service';
import { parsearActualizarMantenimiento, parsearCrearMantenimiento } from './mantenimientos.dto';

@Controller()
export class MantenimientosController {
  constructor(private readonly mantenimientos: MantenimientosService) {}

  @Get('elementos/:id/mantenimientos')
  @UseGuards(CosmosJwtGuard, PermisosGuard)
  @RequierePermisos('INVENTARIO_CONSULTAR')
  listar(@Param('id') id: string, @UsuarioActual() usuario?: UsuarioCosmos) { return this.mantenimientos.listar(id, usuario); }

  @Get('mantenimientos/:id/procedencia')
  @UseGuards(CosmosJwtGuard, PermisosGuard)
  @RequierePermisos('INVENTARIO_CONSULTAR')
  procedencia(@Param('id') id: string, @UsuarioActual() usuario?: UsuarioCosmos) {
    return this.mantenimientos.procedencia(id, usuario);
  }

  @Post('elementos/:id/mantenimientos')
  @UseGuards(CosmosJwtGuard, PermisosGuard)
  @RequierePermisos('ELEMENTO_EDITAR')
  @HttpCode(HttpStatus.CREATED)
  crear(@Param('id') id: string, @Body() cuerpo: unknown, @UsuarioActual() usuario?: UsuarioCosmos) {
    return this.mantenimientos.crear(id, parsearCrearMantenimiento(cuerpoConActor(cuerpo, usuario)), usuario);
  }

  @Patch('mantenimientos/:id')
  @UseGuards(CosmosJwtGuard, PermisosGuard)
  @RequierePermisos('ELEMENTO_EDITAR')
  actualizar(@Param('id') id: string, @Body() cuerpo: unknown, @UsuarioActual() usuario?: UsuarioCosmos) {
    return this.mantenimientos.actualizar(id, parsearActualizarMantenimiento(cuerpo), usuario);
  }
}
