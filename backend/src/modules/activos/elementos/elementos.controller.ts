import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CosmosJwtGuard } from '../../../platform/auth/cosmos-jwt.guard';
import { PermisosGuard } from '../../../platform/auth/permisos.guard';
import { RequierePermisos, UsuarioActual } from '../../../platform/auth/auth.decorators';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';
import { cuerpoConActor } from '../domain/autorizar-escritura';
import { ElementoDetalle } from '../contracts/activos-api';
import { parsearConsultarElementosDto } from './dto/consultar-elementos.dto';
import { parsearCreateElementoDto } from './dto/create-elemento.dto';
import { parsearUpdateElementoDto } from './dto/update-elemento.dto';
import { parsearCreateObservacionDto } from '../observaciones/dto/create-observacion.dto';
import { parsearCreateEvidenciaDto } from '../evidencias/dto/create-evidencia.dto';
import { parsearCreateVerificacionDto } from '../verificaciones/dto/create-verificacion.dto';
import {
  ElementosService,
  EventoHistorialElemento,
  ListadoElementos,
  ObservacionRegistrada,
  EvidenciaRegistrada,
  VerificacionRegistrada,
} from './elementos.service';

@Controller('elementos')
export class ElementosController {
  constructor(private readonly elementosService: ElementosService) {}

  private aulasPermitidas(usuario?: UsuarioCosmos): ReadonlyArray<string> | undefined {
    return usuario && !usuario.administrador && !usuario.aulas.has('*') ? [...usuario.aulas] : undefined;
  }

  @Post()
  @UseGuards(CosmosJwtGuard, PermisosGuard)
  @RequierePermisos('ELEMENTO_CREAR')
  @HttpCode(HttpStatus.CREATED)
  async crear(@Body() cuerpo: unknown, @UsuarioActual() usuario?: UsuarioCosmos): Promise<ElementoDetalle> {
    return this.elementosService.crear(parsearCreateElementoDto(cuerpoConActor(cuerpo, usuario)), usuario);
  }

  @Get()
  @UseGuards(CosmosJwtGuard, PermisosGuard)
  @RequierePermisos('INVENTARIO_CONSULTAR')
  async listar(@Query() consulta: unknown, @UsuarioActual() usuario?: UsuarioCosmos): Promise<ListadoElementos> {
    return this.elementosService.listar(parsearConsultarElementosDto(consulta), this.aulasPermitidas(usuario));
  }

  @Get(':id')
  @UseGuards(CosmosJwtGuard, PermisosGuard)
  @RequierePermisos('INVENTARIO_CONSULTAR')
  async detalle(@Param('id') id: string, @UsuarioActual() usuario?: UsuarioCosmos): Promise<ElementoDetalle> {
    const elemento = await this.elementosService.detalle(id, this.aulasPermitidas(usuario));
    if (elemento === null) {
      throw new NotFoundException({ codigo: 'ELEMENTO_NO_ENCONTRADO' });
    }

    return elemento;
  }

  @Get(':id/historial')
  @UseGuards(CosmosJwtGuard, PermisosGuard)
  @RequierePermisos('INVENTARIO_CONSULTAR')
  async historial(@Param('id') id: string, @UsuarioActual() usuario?: UsuarioCosmos): Promise<ReadonlyArray<EventoHistorialElemento>> {
    return this.elementosService.historial(id, this.aulasPermitidas(usuario));
  }

  @Post(':id/observaciones')
  @UseGuards(CosmosJwtGuard, PermisosGuard)
  @RequierePermisos('ELEMENTO_EDITAR')
  @HttpCode(HttpStatus.CREATED)
  async agregarObservacion(
    @Param('id') id: string,
    @Body() cuerpo: unknown,
    @UsuarioActual() usuario?: UsuarioCosmos,
  ): Promise<ObservacionRegistrada> {
    return this.elementosService.agregarObservacion(id, parsearCreateObservacionDto(cuerpoConActor(cuerpo, usuario)), usuario);
  }

  @Post(':id/evidencias')
  @UseGuards(CosmosJwtGuard, PermisosGuard)
  @RequierePermisos('ELEMENTO_EDITAR')
  @HttpCode(HttpStatus.CREATED)
  async agregarEvidencia(
    @Param('id') id: string,
    @Body() cuerpo: unknown,
    @UsuarioActual() usuario?: UsuarioCosmos,
  ): Promise<EvidenciaRegistrada> {
    return this.elementosService.agregarEvidencia(id, parsearCreateEvidenciaDto(cuerpoConActor(cuerpo, usuario)), usuario);
  }

  @Post(':id/verificaciones')
  @UseGuards(CosmosJwtGuard, PermisosGuard)
  @RequierePermisos('INVENTARIO_VERIFICAR')
  @HttpCode(HttpStatus.CREATED)
  async verificarFisicamente(
    @Param('id') id: string,
    @Body() cuerpo: unknown,
    @UsuarioActual() usuario?: UsuarioCosmos,
  ): Promise<VerificacionRegistrada> {
    return this.elementosService.verificarFisicamente(id, parsearCreateVerificacionDto(cuerpoConActor(cuerpo, usuario)), usuario);
  }

  @Patch(':id')
  @UseGuards(CosmosJwtGuard, PermisosGuard)
  @RequierePermisos('ELEMENTO_EDITAR')
  async actualizar(@Param('id') id: string, @Body() cuerpo: unknown,
    @UsuarioActual() usuario?: UsuarioCosmos): Promise<ElementoDetalle> {
    return this.elementosService.actualizar(id, parsearUpdateElementoDto(cuerpoConActor(cuerpo, usuario)), usuario);
  }
}
