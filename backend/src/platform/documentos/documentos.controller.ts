import { Body, Controller, Get, Header, HttpCode, Param, ParseUUIDPipe, Post, Query, ServiceUnavailableException, StreamableFile, UseGuards } from '@nestjs/common';
import { UsuarioActual } from '../auth/auth.decorators';
import type { UsuarioCosmos } from '../auth/auth.contract';
import { CosmosJwtGuard } from '../auth/cosmos-jwt.guard';
import { DocumentosService } from './documentos.service';
@Controller('documentos')
@UseGuards(CosmosJwtGuard)
export class DocumentosController {
  constructor(private readonly documentos: DocumentosService) {}
  private actor(usuario?: UsuarioCosmos) {
    if (!usuario) throw new ServiceUnavailableException({ codigo: 'COSMOS_NO_CONFIGURADO' });
    return usuario;
  }
  @Get('plantillas')
  plantillas(@UsuarioActual() usuario?: UsuarioCosmos, @Query('tipo') tipo?: string) { return this.documentos.plantillas(this.actor(usuario), tipo); }
  @Post('generaciones')
  @HttpCode(202)
  solicitar(@Body() entrada: unknown, @UsuarioActual() usuario?: UsuarioCosmos) { return this.documentos.solicitar(entrada, this.actor(usuario)); }
  @Post('generaciones/lote')
  @HttpCode(202)
  lote(@Body() entrada: unknown, @UsuarioActual() usuario?: UsuarioCosmos) { return this.documentos.lote(entrada, this.actor(usuario)); }
  @Post('paquetes')
  @HttpCode(202)
  paquete(@Body() entrada: unknown, @UsuarioActual() usuario?: UsuarioCosmos) { return this.documentos.paquete(entrada, this.actor(usuario)); }
  @Get('generaciones/:id')
  consultar(@Param('id', ParseUUIDPipe) id: string, @UsuarioActual() usuario?: UsuarioCosmos) { return this.documentos.consultar(id, this.actor(usuario)); }
  @Get('generaciones/:id/descarga')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  async descargar(@Param('id', ParseUUIDPipe) id: string, @UsuarioActual() usuario?: UsuarioCosmos) {
    const { archivo, contenido } = await this.documentos.descargar(id, this.actor(usuario));
    return new StreamableFile(contenido, { type: archivo.mime, disposition: `attachment; filename*=UTF-8''${encodeURIComponent(archivo.nombreOriginal)}` });
  }
}

