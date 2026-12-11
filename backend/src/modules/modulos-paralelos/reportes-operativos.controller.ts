import { CosmosJwtGuard } from '../../platform/auth/cosmos-jwt.guard';
import { PermisosGuard } from '../../platform/auth/permisos.guard';
import { AdministradorGlobalGuard } from '../../platform/auth/administrador-global.guard';
import { RequierePermisos } from '../../platform/auth/auth.decorators';
import { Controller, Get, Inject, UseGuards } from '@nestjs/common';
import { CONSULTAS_OPERATIVAS_API } from './contracts/modulos-paralelos-api';
import type { ConsultasOperativasApi } from './contracts/modulos-paralelos-api';

@Controller('reportes-operativos')
@UseGuards(CosmosJwtGuard, PermisosGuard, AdministradorGlobalGuard)
export class ReportesOperativosController {
  constructor(@Inject(CONSULTAS_OPERATIVAS_API) private readonly service: ConsultasOperativasApi) {}
  @Get('movimientos') @RequierePermisos('INVENTARIO_CONSULTAR') movimientos() { return this.service.movimientos(); }
  @Get('bodega') @RequierePermisos('BODEGA_CONSULTAR') bodega() { return this.service.bodega(); }
}
