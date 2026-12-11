import { Controller, HttpCode, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { AdministradorGlobalGuard } from '../../platform/auth/administrador-global.guard';
import { CosmosJwtGuard } from '../../platform/auth/cosmos-jwt.guard';
import { UsuarioActual } from '../../platform/auth/auth.decorators';
import type { UsuarioCosmos } from '../../platform/auth/auth.contract';
import { AplicacionSolicitudesHistoricasService } from './aplicacion-solicitudes-historicas.service';

@Controller('solicitudes-historicas')
@UseGuards(CosmosJwtGuard, AdministradorGlobalGuard)
export class AplicacionSolicitudesHistoricasController {
  constructor(private readonly servicio: AplicacionSolicitudesHistoricasService) {}

  @Post('traspasos/:id/aplicar')
  @HttpCode(200)
  aplicarTraspaso(@Param('id', ParseUUIDPipe) id: string, @UsuarioActual() usuario?: UsuarioCosmos) {
    return this.servicio.aplicar(id, 'TRASPASO', usuario);
  }

  @Post('bajas/:id/aplicar')
  @HttpCode(200)
  aplicarBaja(@Param('id', ParseUUIDPipe) id: string, @UsuarioActual() usuario?: UsuarioCosmos) {
    return this.servicio.aplicar(id, 'BAJA', usuario);
  }
}
