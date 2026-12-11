import { AdministradorGlobalGuard } from '../auth/administrador-global.guard';
import { Body, Controller, ForbiddenException, Get, Header, Param, ParseUUIDPipe, Post, Query, ServiceUnavailableException, StreamableFile, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { UsuarioActual } from '../auth/auth.decorators';
import type { UsuarioCosmos } from '../auth/auth.contract';
import { CosmosJwtGuard } from '../auth/cosmos-jwt.guard';
import { PlantillasService } from './plantillas.service';
@Controller('documentos/administracion/plantillas')
@UseGuards(CosmosJwtGuard, AdministradorGlobalGuard)
export class PlantillasController {
  constructor(private readonly plantillas: PlantillasService) {}
  private actor(usuario?: UsuarioCosmos) {
    if (!usuario) throw new ServiceUnavailableException({ codigo: 'COSMOS_NO_CONFIGURADO' });
    if (!usuario.administrador) throw new ForbiddenException({ codigo: 'ADMINISTRACION_GLOBAL_REQUERIDA' });
    return usuario;
  }
  @Get()
  listar(@UsuarioActual() usuario?: UsuarioCosmos, @Query('tipo') tipo?: string) { this.actor(usuario); return this.plantillas.listar(tipo); }
  @Post()
  @UseInterceptors(FileInterceptor('archivo', { limits: { fileSize: 10 * 1024 * 1024, files: 1 } }))
  registrar(@Body() cuerpo: Record<string, unknown>, @UploadedFile() archivo: { buffer: Buffer; originalname: string } | undefined, @UsuarioActual() usuario?: UsuarioCosmos) {
    return this.plantillas.registrar(cuerpo, archivo, this.actor(usuario).id);
  }
  @Post(':id/aprobacion')
  aprobar(@Param('id', ParseUUIDPipe) id: string, @Body() cuerpo: Record<string, unknown>, @UsuarioActual() usuario?: UsuarioCosmos) { return this.plantillas.aprobar(id, cuerpo, this.actor(usuario).id); }
  @Post(':id/retirar')
  retirar(@Param('id', ParseUUIDPipe) id: string, @UsuarioActual() usuario?: UsuarioCosmos) { return this.plantillas.retirar(id, this.actor(usuario).id); }
  @Get(':id/descarga')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  async descargar(@Param('id', ParseUUIDPipe) id: string, @UsuarioActual() usuario?: UsuarioCosmos) {
    const { archivo, contenido } = await this.plantillas.descargar(id, this.actor(usuario));
    return new StreamableFile(contenido, { type: archivo.mime, disposition: `attachment; filename*=UTF-8''${encodeURIComponent(archivo.nombreOriginal)}` });
  }
}

