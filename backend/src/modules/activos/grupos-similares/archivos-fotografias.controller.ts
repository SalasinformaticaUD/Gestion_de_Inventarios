import { BadRequestException, Controller, Get, Header, Param, ParseUUIDPipe, Post, Query, ServiceUnavailableException, StreamableFile, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { consultaCatalogo } from './consulta-catalogo';
import { FileInterceptor } from '@nestjs/platform-express';
import { CosmosJwtGuard } from '../../../platform/auth/cosmos-jwt.guard';
import { PermisosGuard } from '../../../platform/auth/permisos.guard';
import { RequierePermisos, UsuarioActual } from '../../../platform/auth/auth.decorators';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';
import { ArchivosFotografiasService } from './archivos-fotografias.service';

@Controller('grupos-similares/:grupoId/fotografias')
@UseGuards(CosmosJwtGuard, PermisosGuard)
export class ArchivosFotografiasController {
  constructor(private readonly archivos: ArchivosFotografiasService) {}
  private actor(usuario?: UsuarioCosmos): UsuarioCosmos {
    if (!usuario) throw new ServiceUnavailableException({ codigo: 'COSMOS_NO_CONFIGURADO' });
    return usuario;
  }
  @Get()
  @RequierePermisos('INVENTARIO_CONSULTAR')
  listar(@Param('grupoId', ParseUUIDPipe) grupoId: string, @Query() consulta: Record<string, unknown>, @UsuarioActual() usuario?: UsuarioCosmos) {
    const { pagina, tamano } = consultaCatalogo(consulta);
    return this.archivos.listar(grupoId, pagina, tamano, this.actor(usuario));
  }
  @Post('archivos')
  @RequierePermisos('ELEMENTO_EDITAR')
  @UseInterceptors(FileInterceptor('archivo', { limits: { fileSize: 10 * 1024 * 1024, files: 1 } }))
  cargar(@Param('grupoId', ParseUUIDPipe) grupoId: string,
    @UploadedFile() archivo: { buffer: Buffer; originalname: string } | undefined, @UsuarioActual() usuario?: UsuarioCosmos) {
    const actor = this.actor(usuario);
    if (!archivo?.buffer) throw new BadRequestException({ codigo: 'ARCHIVO_REQUERIDO' });
    return this.archivos.cargar(grupoId, archivo, actor);
  }
  @Get(':fotoId')
  @RequierePermisos('INVENTARIO_CONSULTAR')
  metadatos(@Param('grupoId', ParseUUIDPipe) grupoId: string, @Param('fotoId', ParseUUIDPipe) fotoId: string,
    @UsuarioActual() usuario?: UsuarioCosmos) {
    return this.archivos.metadatos(grupoId, fotoId, this.actor(usuario));
  }
  @Get(':fotoId/descarga')
  @RequierePermisos('INVENTARIO_CONSULTAR')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  async descargar(@Param('grupoId', ParseUUIDPipe) grupoId: string, @Param('fotoId', ParseUUIDPipe) fotoId: string,
    @UsuarioActual() usuario?: UsuarioCosmos) {
    const { archivo, contenido } = await this.archivos.descargar(grupoId, fotoId, this.actor(usuario));
    return new StreamableFile(contenido, { type: archivo.mime,
      disposition: `attachment; filename*=UTF-8''${encodeURIComponent(archivo.nombreOriginal)}` });
  }
}
