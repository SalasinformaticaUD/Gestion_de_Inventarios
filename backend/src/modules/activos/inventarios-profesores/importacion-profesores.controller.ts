import { Controller, Get, Param, ParseUUIDPipe, Post, ServiceUnavailableException, UseGuards } from '@nestjs/common';
import { AdministradorGlobalGuard } from '../../../platform/auth/administrador-global.guard';
import { UsuarioActual } from '../../../platform/auth/auth.decorators';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';
import { CosmosJwtGuard } from '../../../platform/auth/cosmos-jwt.guard';
import { ImportacionProfesoresService } from './importacion-profesores.service';

@Controller('inventarios-profesores/importaciones')
@UseGuards(CosmosJwtGuard, AdministradorGlobalGuard)
export class ImportacionProfesoresController {
  constructor(private readonly service: ImportacionProfesoresService) {}
  private actor(usuario?: UsuarioCosmos): string {
    if (!usuario) throw new ServiceUnavailableException({ codigo: 'COSMOS_NO_CONFIGURADO' });
    return usuario.id;
  }
  @Get(':id/borrador')
  detalle(@Param('id', ParseUUIDPipe) id: string, @UsuarioActual() usuario?: UsuarioCosmos) { return this.service.detalle(id, this.actor(usuario)); }
  @Post(':id/publicar')
  publicar(@Param('id', ParseUUIDPipe) id: string, @UsuarioActual() usuario?: UsuarioCosmos) { return this.service.solicitarPublicacion(id, this.actor(usuario)); }
}
