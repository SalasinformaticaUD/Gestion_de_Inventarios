import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, ServiceUnavailableException, UseGuards } from '@nestjs/common';
import { UsuarioActual } from '../../../platform/auth/auth.decorators';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';
import { CosmosJwtGuard } from '../../../platform/auth/cosmos-jwt.guard';
import { AdministradorGlobalGuard } from '../../../platform/auth/administrador-global.guard';
import { RevisionIdentidadHistoricaService } from './revision-identidad-historica.service';

@Controller('importaciones-historicas')
@UseGuards(CosmosJwtGuard, AdministradorGlobalGuard)
export class RevisionIdentidadHistoricaController {
  constructor(private readonly revisiones: RevisionIdentidadHistoricaService) {}

  private actor(usuario?: UsuarioCosmos) {
    if (!usuario) throw new ServiceUnavailableException({ codigo: 'COSMOS_NO_CONFIGURADO' });
    return usuario.id;
  }

  @Get(':id/registros/:registroId/propuestas')
  propuestas(@Param('id', ParseUUIDPipe) id: string, @Param('registroId', ParseUUIDPipe) registroId: string,
    @UsuarioActual() usuario?: UsuarioCosmos) {
    return this.revisiones.propuestas(id, registroId, this.actor(usuario));
  }

  @Patch(':id/registros/:registroId/vinculo')
  vincular(@Param('id', ParseUUIDPipe) id: string, @Param('registroId', ParseUUIDPipe) registroId: string,
    @Body() entrada: unknown, @UsuarioActual() usuario?: UsuarioCosmos) {
    return this.revisiones.vincular(id, registroId, entrada, this.actor(usuario));
  }
}
