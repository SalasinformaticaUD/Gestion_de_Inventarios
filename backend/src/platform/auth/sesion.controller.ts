import { Controller, Get, ServiceUnavailableException, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { UsuarioActual } from './auth.decorators';
import type { UsuarioCosmos } from './auth.contract';
import { CosmosJwtGuard } from './cosmos-jwt.guard';

@ApiTags('sesion')
@Controller('sesion')
export class SesionController {
  @Get()
  @UseGuards(CosmosJwtGuard)
  @ApiOperation({ summary: 'Permisos y ámbitos efectivos del usuario autenticado' })
  obtener(@UsuarioActual() usuario?: UsuarioCosmos) {
    if (!usuario) throw new ServiceUnavailableException({ codigo: 'COSMOS_NO_CONFIGURADO' });
    return {
      usuarioId: usuario.id,
      permisos: [...usuario.permisos].sort(),
      administrador: usuario.administrador,
      ambitos: { aulas: [...usuario.aulas].sort(), bodegas: [...usuario.bodegas].sort() },
    };
  }
}
