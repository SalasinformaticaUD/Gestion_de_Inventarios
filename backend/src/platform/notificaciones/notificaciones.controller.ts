import { BadRequestException, Controller, Get, Patch, Param, ParseUUIDPipe, Query, ServiceUnavailableException, UseGuards } from '@nestjs/common';
import { UsuarioActual } from '../auth/auth.decorators';
import type { UsuarioCosmos } from '../auth/auth.contract';
import { CosmosJwtGuard } from '../auth/cosmos-jwt.guard';
import { NotificacionesService } from './notificaciones.service';

@Controller('notificaciones')
@UseGuards(CosmosJwtGuard)
export class NotificacionesController {
  constructor(private readonly servicio: NotificacionesService) {}
  private actor(usuario?: UsuarioCosmos) {
    if (!usuario) throw new ServiceUnavailableException({ codigo: 'COSMOS_NO_CONFIGURADO' });
    return usuario;
  }
  @Get()
  async listar(@UsuarioActual() usuario?: UsuarioCosmos, @Query('leida') leida?: string, @Query('tipo') tipo?: string) {
    if (leida !== undefined && leida !== 'true' && leida !== 'false') throw new BadRequestException({ codigo: 'FILTRO_LECTURA_INVALIDO' });
    const actor = this.actor(usuario);
    const items = await this.servicio.listar(actor.id, [], leida === undefined ? undefined : leida === 'true');
    return items.filter(item => tipo === undefined || item.tipo === tipo);
  }
  @Patch('leer-todas')
  async todas(@UsuarioActual() usuario?: UsuarioCosmos) {
    return { actualizadas: await this.servicio.marcarTodasLeidas(this.actor(usuario).id) };
  }
  @Patch(':id/leida')
  leer(@Param('id', ParseUUIDPipe) id: string, @UsuarioActual() usuario?: UsuarioCosmos) {
    return this.servicio.marcarLeida(id, this.actor(usuario).id);
  }
}
