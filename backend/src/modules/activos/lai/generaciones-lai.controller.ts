import { Body, Controller, Get, Header, HttpCode, Param, ParseUUIDPipe, Post, ServiceUnavailableException, StreamableFile, UseGuards } from '@nestjs/common';
import { CosmosJwtGuard } from '../../../platform/auth/cosmos-jwt.guard';
import { PermisosGuard } from '../../../platform/auth/permisos.guard';
import { RequierePermisos, UsuarioActual } from '../../../platform/auth/auth.decorators';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';
import { GeneracionesLaiService } from './generaciones-lai.service';

@Controller('lai/generaciones')
@UseGuards(CosmosJwtGuard, PermisosGuard)
@RequierePermisos('DOCUMENTO_LAI_GENERAR')
export class GeneracionesLaiController {
  constructor(private readonly generaciones: GeneracionesLaiService) {}
  private actor(usuario?: UsuarioCosmos): UsuarioCosmos {
    if (!usuario) throw new ServiceUnavailableException({ codigo: 'COSMOS_NO_CONFIGURADO' });
    return usuario;
  }
  @Post()
  @HttpCode(202)
  solicitar(@Body() cuerpo: unknown, @UsuarioActual() usuario?: UsuarioCosmos) { return this.generaciones.solicitar(cuerpo, this.actor(usuario)); }

  @Get(':id')
  consultar(@Param('id', ParseUUIDPipe) id: string, @UsuarioActual() usuario?: UsuarioCosmos) { return this.generaciones.consultar(id, this.actor(usuario)); }

  @Get(':id/descarga')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  async descargar(@Param('id', ParseUUIDPipe) id: string, @UsuarioActual() usuario?: UsuarioCosmos) {
    const { archivo, contenido } = await this.generaciones.descargar(id, this.actor(usuario));
    return new StreamableFile(contenido, { type: archivo.mime, disposition: `attachment; filename*=UTF-8''${encodeURIComponent(archivo.nombreOriginal)}` });
  }
}
