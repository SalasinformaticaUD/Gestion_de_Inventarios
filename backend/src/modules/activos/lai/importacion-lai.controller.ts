import { BadRequestException, Body, Controller, Get, Header, Param, ParseUUIDPipe, Post, Query, ServiceUnavailableException, StreamableFile, UseGuards } from '@nestjs/common';
import { CosmosJwtGuard } from '../../../platform/auth/cosmos-jwt.guard';
import { AdministradorGlobalGuard } from '../../../platform/auth/administrador-global.guard';
import { UsuarioActual } from '../../../platform/auth/auth.decorators';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';
import { enteroPositivo } from '../../../platform/pagination';
import { RevisionLaiService } from './revision-lai.service';

@Controller('lai/importaciones')
@UseGuards(CosmosJwtGuard, AdministradorGlobalGuard)
export class ImportacionLaiController {
  constructor(private readonly revisiones: RevisionLaiService) {}
  private identidad(usuario?: UsuarioCosmos) {
    if (!usuario) throw new ServiceUnavailableException({ codigo: 'COSMOS_NO_CONFIGURADO' });
    return usuario;
  }
  @Get('archivos/:archivoId/normalizado')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  async normalizado(@Param('archivoId', ParseUUIDPipe) archivoId: string, @UsuarioActual() usuario?: UsuarioCosmos) {
    const { contenidoNormalizado } = await this.revisiones.normalizarArchivo(archivoId, this.identidad(usuario));
    return new StreamableFile(contenidoNormalizado, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', disposition: `attachment; filename="LAI-lectura-${archivoId}.xlsx"` });
  }
  @Get(':id/previsualizacion')
  previsualizar(@Param('id', ParseUUIDPipe) id: string, @UsuarioActual() usuario?: UsuarioCosmos,
    @Query('pagina') pagina?: string, @Query('tamano') tamano?: string) {
    const p = enteroPositivo(pagina, 'pagina', 1); const t = enteroPositivo(tamano, 'tamano', 25);
    if ((p - 1) * t > 2_147_483_647) throw new BadRequestException({ codigo: 'PAGINA_INVALIDA' });
    return this.revisiones.previsualizar(id, this.identidad(usuario), p, t);
  }
  @Post(':id/registros/:registroId/revisar')
  revisar(@Param('id', ParseUUIDPipe) id: string, @Param('registroId', ParseUUIDPipe) registroId: string,
    @Body() entrada: unknown, @UsuarioActual() usuario?: UsuarioCosmos) { return this.revisiones.revisar(id, registroId, entrada, this.identidad(usuario).id); }
  @Get(':id/registros/:registroId/propuestas')
  propuestas(@Param('id', ParseUUIDPipe) id: string, @Param('registroId', ParseUUIDPipe) registroId: string, @UsuarioActual() usuario?: UsuarioCosmos) {
    return this.revisiones.propuestas(id, registroId, this.identidad(usuario).id);
  }
}
