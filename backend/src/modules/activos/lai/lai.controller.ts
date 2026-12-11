import { BadRequestException, Controller, Get, Query, UseGuards } from '@nestjs/common';
import { LaiService } from './lai.service';
import { AutorizacionCosmosService } from '../../../platform/auth/autorizacion-cosmos.service';
import { CosmosJwtGuard } from '../../../platform/auth/cosmos-jwt.guard';
import { PermisosGuard } from '../../../platform/auth/permisos.guard';
import { RequierePermisos, UsuarioActual } from '../../../platform/auth/auth.decorators';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';

@Controller('lai')
@UseGuards(CosmosJwtGuard, PermisosGuard)
export class LaiController {
  constructor(private readonly lai: LaiService, private readonly autorizacion: AutorizacionCosmosService) {}

  @Get('previsualizacion')
  @RequierePermisos('DOCUMENTO_LAI_GENERAR')
  previsualizar(@Query('aulaId') aulaId: string, @Query('fechaCorte') fechaCorte: string,
    @UsuarioActual() usuario?: UsuarioCosmos) {
    if (typeof aulaId !== 'string' || aulaId.trim() === '') {
      throw new BadRequestException({ codigo: 'CAMPO_REQUERIDO', campo: 'aulaId' });
    }
    if (typeof fechaCorte !== 'string' || !/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(fechaCorte)) {
      throw new BadRequestException({ codigo: 'CAMPO_INVALIDO', campo: 'fechaCorte' });
    }
    const fecha = new Date(fechaCorte);
    if (Number.isNaN(fecha.getTime())) {
      throw new BadRequestException({ codigo: 'CAMPO_INVALIDO', campo: 'fechaCorte' });
    }
    this.autorizacion.exigirAulas(usuario, [aulaId.trim()]);
    return this.lai.previsualizar(aulaId.trim(), fecha);
  }
}
