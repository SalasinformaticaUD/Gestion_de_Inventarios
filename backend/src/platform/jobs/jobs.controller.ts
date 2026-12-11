import { ConflictException, ForbiddenException, Controller, Get, Header, NotFoundException, Param, ParseUUIDPipe, Post, Query, ServiceUnavailableException, StreamableFile, UseGuards } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { UsuarioActual } from '../auth/auth.decorators';
import type { UsuarioCosmos } from '../auth/auth.contract';
import { CosmosJwtGuard } from '../auth/cosmos-jwt.guard';
import { enteroPositivo } from '../pagination';
import { StorageService } from '../storage/storage.service';
import { JobsService } from './jobs.service';

@Controller('trabajos')
@UseGuards(CosmosJwtGuard)
export class JobsController {
  constructor(private readonly prisma: PrismaService, private readonly jobs: JobsService, private readonly storage: StorageService) {}

  private actor(usuario?: UsuarioCosmos): UsuarioCosmos {
    if (!usuario) throw new ServiceUnavailableException({ codigo: 'COSMOS_NO_CONFIGURADO' });
    return usuario;
  }

  @Get()
  async listar(@UsuarioActual() usuario?: UsuarioCosmos, @Query('pagina') pagina?: string, @Query('tamano') tamano?: string) {
    const actor = this.actor(usuario);
    const page = enteroPositivo(pagina, 'pagina', 1);
    const size = enteroPositivo(tamano, 'tamano', 50);
    const [items, total] = await this.prisma.$transaction([
      this.prisma.trabajo.findMany({ where: { autorId: actor.id }, select: this.campos, orderBy: [{ creadoEn: 'desc' }, { id: 'desc' }], skip: (page - 1) * size, take: size }),
      this.prisma.trabajo.count({ where: { autorId: actor.id } }),
    ]);
    return { items, total, pagina: page, tamano: size };
  }

  private readonly campos = { id: true, tipo: true, estado: true, progreso: true, intentos: true, maxIntentos: true,
    errorCodigo: true, resultadoArchivoId: true, correlationId: true, creadoEn: true, iniciadoEn: true, terminadoEn: true } as const;

  @Get(':id')
  async obtener(@Param('id', ParseUUIDPipe) id: string, @UsuarioActual() usuario?: UsuarioCosmos) {
    const actor = this.actor(usuario);
    const trabajo = await this.prisma.trabajo.findFirst({ where: { id, autorId: actor.id }, select: { ...this.campos, resultado: true } });
    if (!trabajo) throw new NotFoundException({ codigo: 'TRABAJO_NO_ENCONTRADO' });
    if (['HOJAS_VIDA_AULA_GENERAR', 'HOJA_VIDA_GENERAR'].includes(trabajo.tipo) && !actor.administrador) {
      if (!actor.permisos.has('DOCUMENTO_HOJA_VIDA_GENERAR')) throw new ForbiddenException({ codigo: 'PERMISO_DOCUMENTO_INSUFICIENTE' });
      const origen = await this.prisma.trabajo.findUniqueOrThrow({ where: { id }, select: { parametros: true, generacionDocumento: { select: { ambitos: true } } } });
      const ambitos = origen.generacionDocumento?.ambitos as { aulas?: string[]; global?: boolean } | undefined;
      if (!ambitos || ambitos.global || (!actor.aulas.has('*') && ambitos.aulas?.some(a => !actor.aulas.has(a)))) throw new ForbiddenException({ codigo: 'AMBITO_DOCUMENTO_INSUFICIENTE' });
      if (trabajo.tipo === 'HOJA_VIDA_GENERAR') {
        const elemento = await this.prisma.elemento.findUnique({ where: { id: (origen.parametros as { elementoId: string }).elementoId }, select: { ubicacionActualId: true } });
        if (!elemento || (!actor.aulas.has('*') && (!elemento.ubicacionActualId || !actor.aulas.has(elemento.ubicacionActualId)))) throw new ForbiddenException({ codigo: 'AMBITO_AULA_INSUFICIENTE' });
      }
    }
    if (trabajo.tipo === 'INVENTARIO_CONCILIAR') {
      if (!actor.administrador) throw new ForbiddenException({ codigo: 'AMBITO_GLOBAL_REQUERIDO' });
      const resultado = trabajo.resultado as { inventarioId: string; elementoIds: string[]; procesados: number; modificados: number } | null;
      return { ...trabajo, resultado: resultado ? { inventarioId: resultado.inventarioId, total: resultado.elementoIds.length, procesados: resultado.procesados, modificados: resultado.modificados } : null };
    }
    return trabajo;
  }

  @Post(':id/cancelar')
  async cancelar(@Param('id', ParseUUIDPipe) id: string, @UsuarioActual() usuario?: UsuarioCosmos) {
    await this.obtener(id, usuario);
    if (!await this.jobs.cancelarPendiente(id, this.actor(usuario).id)) throw new ConflictException({ codigo: 'TRABAJO_NO_CANCELABLE' });
    return this.obtener(id, usuario);
  }

  @Get(':id/descarga')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  async descargar(@Param('id', ParseUUIDPipe) id: string, @UsuarioActual() usuario?: UsuarioCosmos) {
    const actor = this.actor(usuario);
    const trabajo = await this.obtener(id, actor);
    if (trabajo.estado !== 'COMPLETADO' || !trabajo.resultadoArchivoId) throw new ConflictException({ codigo: 'RESULTADO_NO_DISPONIBLE' });
    const { archivo, contenido } = await this.storage.leer(trabajo.resultadoArchivoId, actor.id, actor);
    return new StreamableFile(contenido, { type: archivo.mime, disposition: `attachment; filename*=UTF-8''${encodeURIComponent(archivo.nombreOriginal)}` });
  }
}
