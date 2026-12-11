import { Body, Controller, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { CosmosJwtGuard } from '../../../platform/auth/cosmos-jwt.guard';
import { AdministradorGlobalGuard } from '../../../platform/auth/administrador-global.guard';
import { UsuarioActual } from '../../../platform/auth/auth.decorators';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';
import { UbicacionPendienteService } from './ubicacion-pendiente.service';

@Controller('elementos/migracion')
@UseGuards(CosmosJwtGuard, AdministradorGlobalGuard)
export class UbicacionPendienteController {
  constructor(private readonly servicio: UbicacionPendienteService) {}
  @Post('registros/:registroId/ubicacion')
  confirmar(@Param('registroId', ParseUUIDPipe) registroId: string, @Body() cuerpo: unknown, @UsuarioActual() usuario?: UsuarioCosmos) {
    return this.servicio.confirmar(registroId, cuerpo, usuario);
  }
}
