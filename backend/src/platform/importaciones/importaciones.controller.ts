import { BadRequestException, Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query, ServiceUnavailableException, UseGuards } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AdministradorGlobalGuard } from '../auth/administrador-global.guard';
import { UsuarioActual } from '../auth/auth.decorators';
import type { UsuarioCosmos } from '../auth/auth.contract';
import { CosmosJwtGuard } from '../auth/cosmos-jwt.guard';
import { enteroPositivo } from '../pagination';
import { ConsolidarImportacionDto, CrearImportacionDto, DecisionImportacionDto, DecisionesLoteImportacionDto } from './importaciones.dto';
import { ImportacionesService } from './importaciones.service';

@Controller('importaciones')
@UseGuards(CosmosJwtGuard, AdministradorGlobalGuard)
export class ImportacionesController {
  constructor(private readonly service: ImportacionesService, private readonly prisma: PrismaService) {}
  private actor(usuario?: UsuarioCosmos): string {
    if (!usuario) throw new ServiceUnavailableException({ codigo: 'COSMOS_NO_CONFIGURADO' });
    return usuario.id;
  }

  @Post()
  crear(@Body() entrada: CrearImportacionDto, @UsuarioActual() usuario?: UsuarioCosmos) { return this.service.crear(entrada, this.actor(usuario)); }

  @Get()
  async listar(@UsuarioActual() usuario?: UsuarioCosmos, @Query('pagina') pagina?: string, @Query('tamano') tamano?: string) {
    const autorId = this.actor(usuario);
    const page = enteroPositivo(pagina, 'pagina', 1);
    const size = enteroPositivo(tamano, 'tamano', 50);
    const [items, total] = await this.prisma.$transaction([
      this.prisma.importacion.findMany({ where: { autorId }, orderBy: [{ creadoEn: 'desc' }, { id: 'desc' }], skip: (page - 1) * size, take: size }),
      this.prisma.importacion.count({ where: { autorId } }),
    ]);
    return { items, total, pagina: page, tamano: size };
  }

  @Get(':id')
  detalle(@Param('id', ParseUUIDPipe) id: string, @UsuarioActual() usuario?: UsuarioCosmos) { return this.service.propia(id, this.actor(usuario)); }

  @Get(':id/registros')
  async registros(@Param('id', ParseUUIDPipe) id: string, @UsuarioActual() usuario?: UsuarioCosmos,
    @Query('pagina') pagina?: string, @Query('tamano') tamano?: string, @Query('clasificacion') clasificacion?: string) {
    await this.service.propia(id, this.actor(usuario));
    if (clasificacion !== undefined && !['LISTA', 'INCOMPLETA', 'DUPLICADA', 'EN_CONFLICTO', 'NO_RECONOCIDA'].includes(clasificacion)) {
      throw new BadRequestException({ codigo: 'CLASIFICACION_INVALIDA' });
    }
    const page = enteroPositivo(pagina, 'pagina', 1);
    const size = enteroPositivo(tamano, 'tamano', 50);
    const where = { importacionId: id, clasificacion };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.registroImportacion.findMany({ where, orderBy: [{ hoja: 'asc' }, { fila: 'asc' }], skip: (page - 1) * size, take: size }),
      this.prisma.registroImportacion.count({ where }),
    ]);
    return { items, total, pagina: page, tamano: size };
  }

  @Post(':id/procesar')
  @HttpCode(202)
  procesar(@Param('id', ParseUUIDPipe) id: string, @UsuarioActual() usuario?: UsuarioCosmos) { return this.service.procesar(id, this.actor(usuario)); }

  @Post(':id/consolidar')
  @HttpCode(202)
  consolidar(@Param('id', ParseUUIDPipe) id: string, @Body() entrada: ConsolidarImportacionDto, @UsuarioActual() usuario?: UsuarioCosmos) {
    return this.service.consolidar(id, this.actor(usuario), entrada.registros, entrada.claveIdempotencia);
  }

  @Post(':id/decisiones')
  @HttpCode(202)
  decidirLote(@Param('id', ParseUUIDPipe) id: string, @Body() entrada: DecisionesLoteImportacionDto, @UsuarioActual() usuario?: UsuarioCosmos) {
    return this.service.solicitarDecisiones(id, this.actor(usuario), entrada.registros, entrada.decision);
  }

  @Post(':id/registros/:registroId/decision')
  decidir(@Param('id', ParseUUIDPipe) id: string, @Param('registroId', ParseUUIDPipe) registroId: string,
    @Body() entrada: DecisionImportacionDto, @UsuarioActual() usuario?: UsuarioCosmos) {
    return this.service.decidir(id, registroId, this.actor(usuario), entrada.decision);
  }
}
