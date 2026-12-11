import { BadRequestException, Controller, Get, Header, Param, ParseUUIDPipe, Query, StreamableFile, UseGuards } from '@nestjs/common';
import { CosmosJwtGuard } from '../../../platform/auth/cosmos-jwt.guard';
import { PermisosGuard } from '../../../platform/auth/permisos.guard';
import { RequierePermisos, UsuarioActual } from '../../../platform/auth/auth.decorators';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';
import { enteroPositivo } from '../../../platform/pagination';
import { ConsultaOficialDelegadaService } from './consulta-oficial-delegada.service';
@Controller('inventarios-profesores/consulta')
@UseGuards(CosmosJwtGuard, PermisosGuard)
@RequierePermisos('INVENTARIO_CONSULTAR')
export class ConsultaOficialDelegadaController {
  constructor(private readonly servicio: ConsultaOficialDelegadaService) {}
  @Get(':id/filas')
  consultar(@Param('id', ParseUUIDPipe) id: string, @Query('pagina') pagina?: string, @Query('tamano') tamano?: string, @UsuarioActual() usuario?: UsuarioCosmos) {
    const p = enteroPositivo(pagina, 'pagina', 1); const t = enteroPositivo(tamano, 'tamano', 25);
    if ((p - 1) * t > 2147483647) throw new BadRequestException({ codigo: 'PAGINA_INVALIDA' });
    return this.servicio.consultar(id, p, t, usuario);
  }
  @Get(':id/original/descarga')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  async descargar(@Param('id', ParseUUIDPipe) id: string, @UsuarioActual() usuario?: UsuarioCosmos) {
    const { archivo, contenido } = await this.servicio.original(id, usuario);
    return new StreamableFile(contenido, { type: archivo.mime, disposition: `attachment; filename*=UTF-8''${encodeURIComponent(archivo.nombreOriginal)}` });
  }
}
