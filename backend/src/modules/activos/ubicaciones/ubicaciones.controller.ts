import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { enteroPositivo } from '../../../platform/pagination';
import { CosmosJwtGuard } from '../../../platform/auth/cosmos-jwt.guard';
import { PermisosGuard } from '../../../platform/auth/permisos.guard';
import { AdministradorGlobalGuard } from '../../../platform/auth/administrador-global.guard';
import { RequierePermisos, UsuarioActual } from '../../../platform/auth/auth.decorators';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';
import { parsearCreateUbicacionDto, parsearUpdateUbicacionDto } from './dto/ubicacion.dto';
import { UbicacionRegistrada, UbicacionesService } from './ubicaciones.service';

@Controller('ubicaciones')
export class UbicacionesController {
  constructor(private readonly ubicacionesService: UbicacionesService) {}

  @Get()
  @UseGuards(CosmosJwtGuard, PermisosGuard)
  @RequierePermisos('INVENTARIO_CONSULTAR')
  async listar(@Query('pagina') pagina?: string, @Query('tamano') tamano?: string,
    @UsuarioActual() usuario?: UsuarioCosmos) {
    const aulas = usuario && !usuario.administrador && !usuario.aulas.has('*') ? [...usuario.aulas] : undefined;
    return this.ubicacionesService.listar(enteroPositivo(pagina, 'pagina', 1), enteroPositivo(tamano, 'tamano', 25), aulas);
  }

  @Post()
  @UseGuards(CosmosJwtGuard, AdministradorGlobalGuard)
  @HttpCode(HttpStatus.CREATED)
  async crear(@Body() cuerpo: unknown, @UsuarioActual() usuario?: UsuarioCosmos): Promise<UbicacionRegistrada> {
    return this.ubicacionesService.crear(parsearCreateUbicacionDto(cuerpo), usuario);
  }

  @Patch(':id')
  @UseGuards(CosmosJwtGuard, AdministradorGlobalGuard)
  async actualizar(@Param('id') id: string, @Body() cuerpo: unknown, @UsuarioActual() usuario?: UsuarioCosmos): Promise<UbicacionRegistrada> {
    return this.ubicacionesService.actualizar(id, parsearUpdateUbicacionDto(cuerpo), usuario);
  }
}
