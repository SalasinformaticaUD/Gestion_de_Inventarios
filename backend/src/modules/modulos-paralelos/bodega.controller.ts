import type { UsuarioCosmos } from '../../platform/auth/auth.contract';
import { cuerpoConActor, actorOpcional } from '../../platform/auth/actor-comando';
import { BadRequestException, Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { RequierePermisos, UsuarioActual } from '../../platform/auth/auth.decorators';
import { CosmosJwtGuard } from '../../platform/auth/cosmos-jwt.guard';
import { PermisosGuard } from '../../platform/auth/permisos.guard';
import { BodegaAmbitoGuard } from '../../platform/auth/bodega-ambito.guard';
import { ActorActualGuard } from '../../platform/auth/actor-actual.guard';
import { BodegaService } from './bodega.service';
const required = (v: unknown, field: string) => { if (typeof v !== 'string' || !v.trim()) throw new BadRequestException({ codigo: 'CAMPO_REQUERIDO', campo: field }); return v.trim(); };
const integer = (v: unknown, field: string) => { if (!Number.isInteger(v)) throw new BadRequestException({ codigo: 'CAMPO_INVALIDO', campo: field }); return v as number; };
@Controller('bodega')
@UseGuards(CosmosJwtGuard, PermisosGuard, BodegaAmbitoGuard, ActorActualGuard)
export class BodegaController {
  constructor(private readonly service: BodegaService) {}
  @Get('categorias') @RequierePermisos('BODEGA_CONSULTAR') categorias() { return this.service.categorias(); }
  @Post('categorias') @HttpCode(HttpStatus.CREATED) @RequierePermisos('BODEGA_INGRESAR') categoria(@Body() body: unknown, @UsuarioActual() usuario?: UsuarioCosmos) { return this.service.crearCategoria(required(cuerpoConActor(body, usuario).nombre, 'nombre'), actorOpcional(body, usuario)); }
  @Get('insumos') @RequierePermisos('BODEGA_CONSULTAR') listar(@Query('buscar') buscar?: string, @Query('categoria') categoria?: string, @Query('nivel') nivel?: string) { return this.service.listar(buscar, categoria, nivel); }
  @Get('insumos/:id') @RequierePermisos('BODEGA_CONSULTAR') detalle(@Param('id') id: string) { return this.service.detalle(id); }
  @Get('insumos/:id/kardex') @RequierePermisos('BODEGA_CONSULTAR') kardex(@Param('id') id: string) { return this.service.kardex(id); }
  @Get('insumos/:id/nivel') @RequierePermisos('BODEGA_CONSULTAR') nivel(@Param('id') id: string) { return this.service.nivel(id); }
  @Get('alertas-categoria') @RequierePermisos('BODEGA_CONSULTAR') alertasCategoria() { return this.service.alertasCategoria(); }
  @Post('insumos') @HttpCode(HttpStatus.CREATED) @RequierePermisos('BODEGA_INGRESAR') crear(@Body() body: unknown, @UsuarioActual() usuario?: UsuarioCosmos) { const b = cuerpoConActor(body, usuario); return this.service.crear({ categoriaId: required(b.categoriaId, 'categoriaId'), nombre: required(b.nombre, 'nombre'), marca: typeof b.marca === 'string' ? b.marca.trim() : undefined, presentacion: required(b.presentacion, 'presentacion'), factorUnidades: integer(b.factorUnidades, 'factorUnidades'), existenciasCerradas: integer(b.existenciasCerradas, 'existenciasCerradas'), unidadesSueltas: integer(b.unidadesSueltas, 'unidadesSueltas'), actorId: required(b.actorId, 'actorId') }); }
  @Patch('insumos/:id') @RequierePermisos('BODEGA_INGRESAR') actualizar(@Param('id') id: string, @Body() body: unknown, @UsuarioActual() usuario?: UsuarioCosmos) { const b = cuerpoConActor(body, usuario); return this.service.actualizar(id, { ...(typeof b.nombre === 'string' ? { nombre: b.nombre.trim() } : {}), ...(typeof b.marca === 'string' ? { marca: b.marca.trim() } : {}), ...(typeof b.presentacion === 'string' ? { presentacion: b.presentacion.trim() } : {}) }, actorOpcional(body, usuario)); }
  @Post('insumos/:id/aperturas') @RequierePermisos('BODEGA_INGRESAR') abrir(@Param('id') id: string, @Body() body: unknown, @UsuarioActual() usuario?: UsuarioCosmos) { const b = cuerpoConActor(body, usuario); return this.service.abrir(id, integer(b.cantidad, 'cantidad'), required(b.actorId, 'actorId')); }
  @Post('insumos/:id/reabastecimientos') @RequierePermisos('BODEGA_INGRESAR') reabastecer(@Param('id') id: string, @Body() body: unknown, @UsuarioActual() usuario?: UsuarioCosmos) { const b = cuerpoConActor(body, usuario); return this.service.reabastecer(id, integer(b.existenciasCerradas, 'existenciasCerradas'), integer(b.unidadesSueltas, 'unidadesSueltas'), required(b.actorId, 'actorId')); }
  @Post('insumos/:id/ajustes') @RequierePermisos('BODEGA_AJUSTAR') ajustar(@Param('id') id: string, @Body() body: unknown, @UsuarioActual() usuario?: UsuarioCosmos) { const b = cuerpoConActor(body, usuario); return this.service.ajustar(id, integer(b.existenciasCerradas, 'existenciasCerradas'), integer(b.unidadesSueltas, 'unidadesSueltas'), required(b.motivo, 'motivo'), required(b.observacion, 'observacion'), required(b.actorId, 'actorId')); }
}
