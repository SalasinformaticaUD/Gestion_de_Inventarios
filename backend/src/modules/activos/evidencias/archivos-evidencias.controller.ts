import { BadRequestException, Controller, Get, Header, Param, ParseUUIDPipe, Post, ServiceUnavailableException, StreamableFile, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { CosmosJwtGuard } from '../../../platform/auth/cosmos-jwt.guard';
import { PermisosGuard } from '../../../platform/auth/permisos.guard';
import { RequierePermisos, UsuarioActual } from '../../../platform/auth/auth.decorators';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';
import { ArchivosEvidenciasService } from './archivos-evidencias.service';

@Controller('elementos/:elementoId/evidencias/archivos')
@UseGuards(CosmosJwtGuard, PermisosGuard)
export class ArchivosEvidenciasController {
  constructor(private readonly archivos: ArchivosEvidenciasService) {}
  private usuario(usuario?: UsuarioCosmos): UsuarioCosmos {
    if (!usuario) throw new ServiceUnavailableException({ codigo: 'COSMOS_NO_CONFIGURADO' });
    return usuario;
  }
  @Post()
  @RequierePermisos('ELEMENTO_EDITAR')
  @UseInterceptors(FileInterceptor('archivo', { limits: { fileSize: 10 * 1024 * 1024, files: 1 } }))
  cargar(@Param('elementoId', ParseUUIDPipe) id: string,
    @UploadedFile() archivo: { buffer: Buffer; originalname: string } | undefined,
    @UsuarioActual() usuario?: UsuarioCosmos) {
    const actor = this.usuario(usuario);
    if (!archivo?.buffer) throw new BadRequestException({ codigo: 'ARCHIVO_REQUERIDO' });
    return this.archivos.cargar(id, archivo, actor);
  }
  @Get(':evidenciaId')
  @RequierePermisos('INVENTARIO_CONSULTAR')
  metadatos(@Param('elementoId', ParseUUIDPipe) id: string,
    @Param('evidenciaId', ParseUUIDPipe) evidenciaId: string, @UsuarioActual() usuario?: UsuarioCosmos) {
    return this.archivos.metadatos(id, evidenciaId, this.usuario(usuario));
  }
  @Get(':evidenciaId/descarga')
  @RequierePermisos('INVENTARIO_CONSULTAR')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  async descargar(@Param('elementoId', ParseUUIDPipe) id: string,
    @Param('evidenciaId', ParseUUIDPipe) evidenciaId: string, @UsuarioActual() usuario?: UsuarioCosmos) {
    const { archivo, contenido } = await this.archivos.descargar(id, evidenciaId, this.usuario(usuario));
    return new StreamableFile(contenido, { type: archivo.mime,
      disposition: `attachment; filename*=UTF-8''${encodeURIComponent(archivo.nombreOriginal)}` });
  }
}
