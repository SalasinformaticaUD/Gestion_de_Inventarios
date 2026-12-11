import { BadRequestException, Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query, ServiceUnavailableException, UseGuards } from '@nestjs/common';
import { consultaCatalogo } from './consulta-catalogo';
import { CosmosJwtGuard } from '../../../platform/auth/cosmos-jwt.guard';
import { PermisosGuard } from '../../../platform/auth/permisos.guard';
import { RequierePermisos, UsuarioActual } from '../../../platform/auth/auth.decorators';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';
import { cuerpoConActor } from '../domain/autorizar-escritura';
import { GruposSimilaresService } from './grupos-similares.service';

function registro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function requerido(valor: unknown, campo: string): string {
  if (typeof valor !== 'string' || valor.trim() === '') {
    throw new BadRequestException({ codigo: 'CAMPO_REQUERIDO', campo });
  }
  return valor.trim();
}

@Controller('grupos-similares')
export class GruposSimilaresController {
  constructor(private readonly grupos: GruposSimilaresService) {}

  @Get()
  @UseGuards(CosmosJwtGuard, PermisosGuard)
  @RequierePermisos('INVENTARIO_CONSULTAR')
  listar(@Query() consulta: Record<string, unknown>, @UsuarioActual() usuario?: UsuarioCosmos) {
    if (!usuario) throw new ServiceUnavailableException({ codigo: 'COSMOS_NO_CONFIGURADO' });
    const { buscar, pagina, tamano } = consultaCatalogo(consulta, true);
    return this.grupos.listar(buscar, pagina, tamano, usuario);
  }

  @Post()
  @UseGuards(CosmosJwtGuard, PermisosGuard)
  @RequierePermisos('ELEMENTO_EDITAR')
  @HttpCode(HttpStatus.CREATED)
  crear(@Body() cuerpo: unknown, @UsuarioActual() usuario?: UsuarioCosmos) {
    if (!registro(cuerpo) || !Array.isArray(cuerpo.elementoIds) ||
        cuerpo.elementoIds.length === 0 || cuerpo.elementoIds.length > 100 ||
        cuerpo.elementoIds.some((id) => typeof id !== 'string' || id.trim() === '') ||
        new Set(cuerpo.elementoIds).size !== cuerpo.elementoIds.length) {
      throw new BadRequestException({ codigo: 'ELEMENTOS_INVALIDOS' });
    }
    return this.grupos.crear(requerido(cuerpo.nombre, 'nombre'), cuerpo.elementoIds as string[], usuario);
  }

  @Post(':id/fotografia')
  @UseGuards(CosmosJwtGuard, PermisosGuard)
  @RequierePermisos('ELEMENTO_EDITAR')
  @HttpCode(HttpStatus.CREATED)
  fotografia(@Param('id') id: string, @Body() cuerpo: unknown, @UsuarioActual() usuario?: UsuarioCosmos) {
    if (!registro(cuerpo)) throw new BadRequestException({ codigo: 'CUERPO_INVALIDO' });
    const datos = cuerpoConActor(cuerpo, usuario);
    return this.grupos.agregarFotografia(id, {
      referenciaAlmacenamiento: requerido(datos.referenciaAlmacenamiento, 'referenciaAlmacenamiento'),
      nombre: requerido(datos.nombre, 'nombre'),
      mime: requerido(datos.mime, 'mime'),
      actorId: requerido(datos.actorId, 'actorId'),
    }, usuario);
  }
}
