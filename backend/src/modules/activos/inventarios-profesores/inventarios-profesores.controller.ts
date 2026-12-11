import { AdministradorGlobalGuard } from '../../../platform/auth/administrador-global.guard';
import { Body, Controller, Get, Header, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, ServiceUnavailableException, StreamableFile, UseGuards } from '@nestjs/common';
import { OriginalesInventariosService } from './originales-inventarios.service';
import { CosmosJwtGuard } from '../../../platform/auth/cosmos-jwt.guard';
import { PermisosGuard } from '../../../platform/auth/permisos.guard';
import { RequierePermisos, UsuarioActual } from '../../../platform/auth/auth.decorators';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';
import { cuerpoConActor } from '../domain/autorizar-escritura';
import { parsearCreateInventarioProfesor } from './dto/inventario-profesor.dto';
import { FilaInventarioResultado, InventarioProfesorResumen, InventariosProfesoresService } from './inventarios-profesores.service';

@Controller('inventarios-profesores')
@UseGuards(CosmosJwtGuard, AdministradorGlobalGuard)
export class InventariosProfesoresController {
  constructor(private readonly inventarios: InventariosProfesoresService, private readonly originales: OriginalesInventariosService) {}

  @Post()
  @UseGuards(PermisosGuard)
  @RequierePermisos('INVENTARIO_PROFESOR_GESTIONAR')
  @HttpCode(HttpStatus.CREATED)
  async registrar(@Body() cuerpo: unknown, @UsuarioActual() usuario?: UsuarioCosmos): Promise<InventarioProfesorResumen> {
    return this.inventarios.registrar(parsearCreateInventarioProfesor(cuerpoConActor(cuerpo, usuario)), usuario);
  }

  @Get('buscar-placa/:placa')
  @UseGuards(PermisosGuard)
  @RequierePermisos('INVENTARIO_PROFESOR_GESTIONAR')
  async buscarPlaca(@Param('placa') placa: string) {
    return this.inventarios.buscarPlaca(placa);
  }

  @Get(':id/original')
  @UseGuards(PermisosGuard)
  @RequierePermisos('INVENTARIO_PROFESOR_GESTIONAR')
  original(@Param('id', ParseUUIDPipe) id: string, @UsuarioActual() usuario?: UsuarioCosmos) {
    if (!usuario) throw new ServiceUnavailableException({ codigo: 'COSMOS_NO_CONFIGURADO' });
    return this.originales.metadatos(id, usuario);
  }

  @Get(':id/original/descarga')
  @UseGuards(PermisosGuard)
  @RequierePermisos('INVENTARIO_PROFESOR_GESTIONAR')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  async descargarOriginal(@Param('id', ParseUUIDPipe) id: string, @UsuarioActual() usuario?: UsuarioCosmos) {
    if (!usuario) throw new ServiceUnavailableException({ codigo: 'COSMOS_NO_CONFIGURADO' });
    const { archivo, contenido } = await this.originales.descargar(id, usuario);
    return new StreamableFile(contenido, { type: archivo.mime,
      disposition: `attachment; filename*=UTF-8''${encodeURIComponent(archivo.nombreOriginal)}` });
  }

  @Get(':id')
  @UseGuards(PermisosGuard)
  @RequierePermisos('INVENTARIO_PROFESOR_GESTIONAR')
  async detalle(@Param('id') id: string): Promise<InventarioProfesorResumen> {
    return this.inventarios.detalle(id);
  }

  @Get(':id/filas')
  @UseGuards(PermisosGuard)
  @RequierePermisos('INVENTARIO_PROFESOR_GESTIONAR')
  async filas(@Param('id') id: string): Promise<ReadonlyArray<FilaInventarioResultado>> {
    return this.inventarios.filas(id);
  }
}
