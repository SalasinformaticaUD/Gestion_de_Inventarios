import { AdministradorGlobalGuard } from '../auth/administrador-global.guard';
import { Controller, ForbiddenException, Get, Query, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CosmosJwtGuard } from '../auth/cosmos-jwt.guard';
import { CosmosJwtService } from '../auth/cosmos-jwt.service';
import { RequierePermisos, UsuarioActual } from '../auth/auth.decorators';
import { PermisosGuard } from '../auth/permisos.guard';
import type { UsuarioCosmos } from '../auth/auth.contract';
import { AuditService } from './audit.service';
import type { FiltroAuditoria } from './audit.service';

@ApiTags('auditoria')
@Controller('auditoria')
@UseGuards(CosmosJwtGuard, PermisosGuard, AdministradorGlobalGuard)
@RequierePermisos('AUDITORIA_CONSULTAR')
export class AuditController {
  constructor(private readonly audit: AuditService, private readonly jwt: CosmosJwtService) {}

  @Get()
  @ApiOperation({ summary: 'Consultar eventos de auditoría con alcance administrativo global' })
  listar(@Query() filtro: FiltroAuditoria, @UsuarioActual() usuario?: UsuarioCosmos) {
    if (this.jwt.activo() && !usuario?.administrador) {
      throw new ForbiddenException({ codigo: 'AUDITORIA_REQUIERE_PERMISO_GLOBAL' });
    }
    return this.audit.listar(filtro);
  }
}
