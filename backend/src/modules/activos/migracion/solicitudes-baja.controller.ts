import { Body, Controller, Get, Patch, Post, Param, ParseUUIDPipe, ForbiddenException, UseGuards } from '@nestjs/common';
import { CosmosJwtGuard } from '../../../platform/auth/cosmos-jwt.guard';
import { AdministradorGlobalGuard } from '../../../platform/auth/administrador-global.guard';
import { UsuarioActual } from '../../../platform/auth/auth.decorators';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';
import { SolicitudesBajaService } from './solicitudes-baja.service';
import { RevisionBajasService } from './revision-bajas.service';
@Controller('solicitudes-historicas/bajas')
@UseGuards(CosmosJwtGuard,AdministradorGlobalGuard)
export class SolicitudesBajaController {
  constructor(private readonly servicio:SolicitudesBajaService,private readonly revision:RevisionBajasService){}
  private actor(u?:UsuarioCosmos){if(!u?.administrador)throw new ForbiddenException({codigo:'ADMINISTRACION_GLOBAL_REQUERIDA'});return u.id;}
  @Post('archivos/:archivoId')
  incorporar(@Param('archivoId',ParseUUIDPipe) archivoId:string,@UsuarioActual() u?:UsuarioCosmos){return this.servicio.incorporar(archivoId,this.actor(u),u);}
  @Patch(':id/soporte')
  soporte(@Param('id', ParseUUIDPipe) id: string, @Body() cuerpo: unknown, @UsuarioActual() usuario?: UsuarioCosmos) {
    if (!usuario?.administrador) throw new ForbiddenException({ codigo: 'ADMINISTRACION_GLOBAL_REQUERIDA' });
    return this.revision.revisarSoporte(id, cuerpo, usuario);
  }

  @Get(':id/preparacion')
  preparacion(@Param('id',ParseUUIDPipe) id:string,@UsuarioActual() u?:UsuarioCosmos){return this.revision.preparacion(id,this.actor(u));}
  @Patch(':id/registros/:registroId/vinculo')
  vinculo(@Param('id',ParseUUIDPipe) id:string,@Param('registroId',ParseUUIDPipe) registroId:string,@Body() cuerpo:unknown,@UsuarioActual() u?:UsuarioCosmos){return this.revision.revisarBien(id,registroId,cuerpo,this.actor(u));}
  @Get(':id/registros/:registroId/propuestas')
  propuestas(@Param('id',ParseUUIDPipe) id:string,@Param('registroId',ParseUUIDPipe) registroId:string,@UsuarioActual() u?:UsuarioCosmos){return this.revision.propuestas(id,registroId,this.actor(u));}}
