import { AuditService } from '../audit/audit.service';
import { AdministradorGlobalGuard } from '../auth/administrador-global.guard';
import { BadRequestException, Controller, ForbiddenException, Get, Param, ParseUUIDPipe, Post, Query, ServiceUnavailableException, UseGuards } from '@nestjs/common';
import { UsuarioActual } from '../auth/auth.decorators';
import type { UsuarioCosmos } from '../auth/auth.contract';
import { CosmosJwtGuard } from '../auth/cosmos-jwt.guard';
import { AlertasService } from './alertas.service';
import { PrismaService } from '../../prisma/prisma.service';
import { NotFoundException } from '@nestjs/common';

@Controller('alertas')
@UseGuards(CosmosJwtGuard, AdministradorGlobalGuard)
export class AlertasController {
  constructor(private readonly servicio: AlertasService, private readonly prisma: PrismaService, private readonly audit: AuditService) {}
  private actor(usuario?: UsuarioCosmos) {
    if (!usuario) throw new ServiceUnavailableException({ codigo: 'COSMOS_NO_CONFIGURADO' });
    if (!usuario.administrador) throw new ForbiddenException({ codigo: 'ADMINISTRACION_GLOBAL_REQUERIDA' });
    return usuario;
  }
  @Get()
  listar(@UsuarioActual() usuario?: UsuarioCosmos, @Query('estado') estado?: string,
    @Query('tipo') tipo?: string, @Query('severidad') severidad?: string, @Query('ambito') ambito?: string) {
    this.actor(usuario);
    if (estado !== undefined && estado !== 'ABIERTA' && estado !== 'RESUELTA') throw new BadRequestException({ codigo: 'ESTADO_ALERTA_INVALIDO' });
    return this.servicio.listar({ estado, tipo, severidad, ambito });
  }
  @Post(':id/resolver')
  async resolver(@Param('id', ParseUUIDPipe) id: string, @UsuarioActual() usuario?: UsuarioCosmos) {
    const actor = this.actor(usuario);
    const alerta = await this.prisma.alertaCondicion.findUnique({ where: { id } });
    if (!alerta) throw new NotFoundException({ codigo: 'ALERTA_NO_ENCONTRADA' });
    if (alerta.tipo !== 'TRABAJO_FALLIDO') throw new BadRequestException({ codigo: 'RESOLVER_DESDE_MODULO_ORIGEN' });
    await this.prisma.$transaction(async tx => {
      await this.servicio.resolver(alerta.clave, actor.id, tx);
      await this.audit.registrar({ actorId: actor.id, accion: 'RESOLVE', entidad: 'AlertaCondicion', entidadId: id, fuente: 'ALERTAS', valoresDespues: { estado: 'RESUELTA' } }, tx);
    });
    return { id, estado: 'RESUELTA' };
  }
}
