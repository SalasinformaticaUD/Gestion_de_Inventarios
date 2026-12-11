import { BadRequestException, Body, Controller, ForbiddenException, Get, Header, Param, Post, ServiceUnavailableException, StreamableFile, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { TipoArchivo } from '@prisma/client';
import { UsuarioActual } from '../auth/auth.decorators';
import type { UsuarioCosmos } from '../auth/auth.contract';
import { CosmosJwtGuard } from '../auth/cosmos-jwt.guard';
import { StorageService } from './storage.service';

const PERMISOS_CARGA: Partial<Record<TipoArchivo, readonly string[]>> = {
  IMPORTACION: ['INVENTARIO_PROFESOR_GESTIONAR', 'BODEGA_INGRESAR'],
  EVIDENCIA: ['ELEMENTO_EDITAR'],
  FOTOGRAFIA: ['ELEMENTO_EDITAR'],
  TRASPASO: ['TRASPASO_APLICAR'],
  BAJA: ['BAJA_APLICAR'],
};

@Controller('archivos')
@UseGuards(CosmosJwtGuard)
export class ArchivosController {
  constructor(private readonly storage: StorageService) {}

  @Post()
  @UseInterceptors(FileInterceptor('archivo', { limits: { fileSize: 10 * 1024 * 1024, files: 1 } }))
  async cargar(@Body('tipo') tipo: unknown, @UploadedFile() archivo: { buffer: Buffer; originalname: string } | undefined,
    @UsuarioActual() usuario?: UsuarioCosmos) {
    if (!usuario) throw new ServiceUnavailableException({ codigo: 'COSMOS_NO_CONFIGURADO' });
    if (typeof tipo !== 'string' || !Object.values(TipoArchivo).includes(tipo as TipoArchivo) || !PERMISOS_CARGA[tipo as TipoArchivo]) {
      throw new BadRequestException({ codigo: 'TIPO_ARCHIVO_INVALIDO' });
    }
    if (!usuario.administrador && !PERMISOS_CARGA[tipo as TipoArchivo]!.some((permiso) => usuario.permisos.has(permiso))) {
      throw new ForbiddenException({ codigo: 'PERMISO_CARGA_INSUFICIENTE' });
    }
    if (!archivo?.buffer || typeof archivo.originalname !== 'string') throw new BadRequestException({ codigo: 'ARCHIVO_REQUERIDO' });
    const guardado = await this.storage.guardar({ tipo: tipo as TipoArchivo, contenido: archivo.buffer,
      nombreOriginal: archivo.originalname, autorId: usuario.id });
    return { id: guardado.id, tipo: guardado.tipo, nombreOriginal: guardado.nombreOriginal,
      mime: guardado.mime, tamanoBytes: guardado.tamanoBytes, sha256: guardado.sha256, creadoEn: guardado.creadoEn };
  }

  @Get(':id')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  async descargar(@Param('id') id: string, @UsuarioActual() usuario?: UsuarioCosmos): Promise<StreamableFile> {
    if (!usuario) throw new ServiceUnavailableException({ codigo: 'COSMOS_NO_CONFIGURADO' });
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      throw new BadRequestException({ codigo: 'ARCHIVO_ID_INVALIDO' });
    }
    const { archivo, contenido } = await this.storage.leer(id, usuario.id, usuario);
    return new StreamableFile(contenido, {
      type: archivo.mime,
      disposition: `attachment; filename*=UTF-8''${encodeURIComponent(archivo.nombreOriginal)}`,
    });
  }
}
