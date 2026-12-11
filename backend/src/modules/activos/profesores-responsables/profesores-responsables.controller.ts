import { AdministradorGlobalGuard } from '../../../platform/auth/administrador-global.guard';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';
import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { CosmosJwtGuard } from '../../../platform/auth/cosmos-jwt.guard';
import { PermisosGuard } from '../../../platform/auth/permisos.guard';
import { RequierePermisos, UsuarioActual } from '../../../platform/auth/auth.decorators';
import { parsearActualizacionProfesorResponsable, parsearProfesorResponsable } from './dto/profesor-responsable.dto';
import { ProfesorResponsableResumen, ProfesoresResponsablesService } from './profesores-responsables.service';
import { InventarioProfesorResumen, InventariosProfesoresService } from '../inventarios-profesores/inventarios-profesores.service';
import { ConciliacionService } from '../conciliacion/conciliacion.service';

@Controller('profesores-responsables')
@UseGuards(CosmosJwtGuard, AdministradorGlobalGuard)
export class ProfesoresResponsablesController {
  constructor(
    private readonly profesores: ProfesoresResponsablesService,
    private readonly inventarios: InventariosProfesoresService,
    private readonly conciliacion: ConciliacionService,
  ) {}
  @Get()
  @UseGuards(PermisosGuard)
  @RequierePermisos('INVENTARIO_PROFESOR_GESTIONAR')
  async listar(): Promise<ReadonlyArray<ProfesorResponsableResumen>> { return this.profesores.listar(); }
  @Post() @HttpCode(HttpStatus.CREATED)
  @UseGuards(PermisosGuard)
  @RequierePermisos('INVENTARIO_PROFESOR_GESTIONAR')
  async crear(@Body() cuerpo: unknown, @UsuarioActual() usuario?: UsuarioCosmos): Promise<ProfesorResponsableResumen> {
    return this.profesores.crear(parsearProfesorResponsable(cuerpo), usuario);
  }
  @Patch(':id')
  @UseGuards(PermisosGuard)
  @RequierePermisos('INVENTARIO_PROFESOR_GESTIONAR')
  async actualizar(@Param('id') id: string, @Body() cuerpo: unknown, @UsuarioActual() usuario?: UsuarioCosmos): Promise<ProfesorResponsableResumen> {
    return this.profesores.actualizar(id, parsearActualizacionProfesorResponsable(cuerpo), usuario);
  }

  @Get(':id/inventarios')
  @UseGuards(PermisosGuard)
  @RequierePermisos('INVENTARIO_PROFESOR_GESTIONAR')
  async inventariosPorProfesor(@Param('id') id: string): Promise<ReadonlyArray<InventarioProfesorResumen>> {
    return this.inventarios.listarPorProfesor(id);
  }

  @Get(':id/elementos')
  @UseGuards(PermisosGuard)
  @RequierePermisos('INVENTARIO_PROFESOR_GESTIONAR')
  elementosPorProfesor(
    @Param('id') id: string,
    @Query('agrupado') agrupado?: string,
  ) {
    const esAgrupado = agrupado === 'true' || agrupado === '1';
    return this.conciliacion.elementosPorProfesor(id, esAgrupado);
  }
}
