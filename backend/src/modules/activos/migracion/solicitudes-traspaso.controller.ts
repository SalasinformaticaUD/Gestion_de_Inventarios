import { RevisionTraspasosService } from './revision-traspasos.service';
import { Body, Controller, Get, Patch, Param, ParseUUIDPipe, ForbiddenException, Post, UseGuards, BadRequestException } from '@nestjs/common';
import { CosmosJwtGuard } from '../../../platform/auth/cosmos-jwt.guard';
import { AdministradorGlobalGuard } from '../../../platform/auth/administrador-global.guard';
import { UsuarioActual } from '../../../platform/auth/auth.decorators';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';
import { SolicitudesTraspasoService } from './solicitudes-traspaso.service';
@Controller('solicitudes-historicas/traspasos')
@UseGuards(CosmosJwtGuard, AdministradorGlobalGuard)
export class SolicitudesTraspasoController {
  constructor(private readonly servicio: SolicitudesTraspasoService, private readonly revision: RevisionTraspasosService) {}
  @Post()
  incorporar(@Body() cuerpo: unknown, @UsuarioActual() usuario?: UsuarioCosmos) {
    if (!usuario?.administrador) throw new ForbiddenException({ codigo: 'ADMINISTRACION_GLOBAL_REQUERIDA' });
    const v = cuerpo as { archivoId?: string };
    if (!v || typeof v !== 'object' || Object.keys(v).some(k => k !== 'archivoId') || typeof v.archivoId !== 'string' || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v.archivoId)) throw new BadRequestException({ codigo: 'ARCHIVO_ID_INVALIDO' });
    return this.servicio.incorporar(v.archivoId, usuario.id, usuario);
  }
  private actor(usuario?: UsuarioCosmos) { if (!usuario?.administrador) throw new ForbiddenException({ codigo: 'ADMINISTRACION_GLOBAL_REQUERIDA' }); return usuario.id; }
  @Patch(':id/soporte')
  soporte(@Param('id', ParseUUIDPipe) id: string, @Body() cuerpo: unknown, @UsuarioActual() usuario?: UsuarioCosmos) {
    if (!usuario?.administrador) throw new ForbiddenException({ codigo: 'ADMINISTRACION_GLOBAL_REQUERIDA' });
    return this.revision.revisarSoporte(id, cuerpo, usuario);
  }

  @Get(':id/preparacion')
  preparacion(@Param('id', ParseUUIDPipe) id: string, @UsuarioActual() usuario?: UsuarioCosmos) { return this.revision.preparacion(id, this.actor(usuario)); }
  @Patch(':id/responsables')
  responsables(@Param('id', ParseUUIDPipe) id: string, @Body() cuerpo: unknown, @UsuarioActual() usuario?: UsuarioCosmos) { return this.revision.revisarResponsables(id, cuerpo, this.actor(usuario)); }
  @Patch(':id/registros/:registroId/vinculo')
  vinculo(@Param('id', ParseUUIDPipe) id: string, @Param('registroId', ParseUUIDPipe) registroId: string, @Body() cuerpo: unknown, @UsuarioActual() usuario?: UsuarioCosmos) { return this.revision.revisarBien(id, registroId, cuerpo, this.actor(usuario)); }  @Get(':id/registros/:registroId/propuestas')
  propuestas(@Param('id',ParseUUIDPipe) id:string,@Param('registroId',ParseUUIDPipe) registroId:string,@UsuarioActual() u?:UsuarioCosmos){return this.revision.propuestas(id,registroId,this.actor(u));}}
