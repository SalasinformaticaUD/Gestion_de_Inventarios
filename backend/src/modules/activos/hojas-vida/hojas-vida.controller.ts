import { BadRequestException, Controller, Get, Param, ParseUUIDPipe, Query, UseGuards } from '@nestjs/common';
import { HojasVidaService } from './hojas-vida.service';
import { AutorizacionCosmosService } from '../../../platform/auth/autorizacion-cosmos.service';
import { CosmosJwtGuard } from '../../../platform/auth/cosmos-jwt.guard';
import { PermisosGuard } from '../../../platform/auth/permisos.guard';
import { RequierePermisos, UsuarioActual } from '../../../platform/auth/auth.decorators';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';

@Controller('hojas-vida')
@UseGuards(CosmosJwtGuard, PermisosGuard)
export class HojasVidaController {
  constructor(private readonly hojasVida: HojasVidaService, private readonly autorizacion: AutorizacionCosmosService) {}

  @Get('elegibles')
  @RequierePermisos('DOCUMENTO_HOJA_VIDA_GENERAR')
  elegibles(@Query('aulaId') aulaId: string, @UsuarioActual() usuario?: UsuarioCosmos) {
    if (typeof aulaId !== 'string' || aulaId.trim() === '') {
      throw new BadRequestException({ codigo: 'CAMPO_REQUERIDO', campo: 'aulaId' });
    }
    this.autorizacion.exigirAulas(usuario, [aulaId.trim()]);
    return this.hojasVida.elegibles(aulaId.trim());
  }

  @Get('elementos/:elementoId')
  @RequierePermisos('DOCUMENTO_HOJA_VIDA_GENERAR')
  elemento(@Param('elementoId') elementoId: string, @UsuarioActual() usuario?: UsuarioCosmos) {
    const aulas = usuario && !usuario.administrador && !usuario.aulas.has('*') ? [...usuario.aulas] : undefined;
    return this.hojasVida.elemento(elementoId, aulas);
  }

  @Get('elementos/:elementoId/procedencia')
  @RequierePermisos('DOCUMENTO_HOJA_VIDA_GENERAR')
  procedencia(@Param('elementoId', ParseUUIDPipe) elementoId: string, @UsuarioActual() usuario?: UsuarioCosmos) {
    return this.hojasVida.procedenciaDatosTecnicos(elementoId, usuario && !usuario.administrador && !usuario.aulas.has('*') ? [...usuario.aulas] : undefined);
  }

  @Get('previsualizacion-lote')
  @RequierePermisos('DOCUMENTO_HOJA_VIDA_GENERAR')
  lote(@Query('aulaId') aulaId: string, @UsuarioActual() usuario?: UsuarioCosmos) {
    if (typeof aulaId !== 'string' || aulaId.trim() === '') {
      throw new BadRequestException({ codigo: 'CAMPO_REQUERIDO', campo: 'aulaId' });
    }
    this.autorizacion.exigirAulas(usuario, [aulaId.trim()]);
    return this.hojasVida.previsualizarLote(aulaId.trim());
  }
}
