import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { createHash } from 'node:crypto';

export interface PublicarNotificacion {
  readonly eventoClave: string;
  readonly tipo: string;
  readonly enlace: string;
  readonly destinatarioId?: string;
  readonly audiencia?: string;
}

@Injectable()
export class NotificacionesService {
  constructor(private readonly prisma: PrismaService) {}

  async publicar(entrada: PublicarNotificacion) {
    const destino = entrada.destinatarioId?.trim();
    const audiencia = entrada.audiencia?.trim();
    if (!entrada.eventoClave.trim() || !entrada.tipo.trim() || Boolean(destino) === Boolean(audiencia) ||
      !entrada.enlace.startsWith('/inventarios/') || entrada.enlace.includes('://')) {
      throw new BadRequestException({ code: 'NOTIFICACION_INVALIDA' });
    }
    const clave = createHash('sha256').update(`${entrada.eventoClave}\0${destino ? `usuario:${destino}` : `audiencia:${audiencia}`}`).digest('hex');
    return this.prisma.notificacion.upsert({
      where: { clave },
      create: { clave, tipo: entrada.tipo.trim(), enlace: entrada.enlace, destinatarioId: destino, audiencia },
      update: {},
    });
  }

  async listar(usuarioId: string, audiencias: readonly string[] = [], leida?: boolean) {
    if (!usuarioId.trim()) throw new BadRequestException({ code: 'USUARIO_REQUERIDO' });
    const items = await this.prisma.notificacion.findMany({
      where: { OR: [{ destinatarioId: usuarioId }, ...(audiencias.length ? [{ audiencia: { in: [...audiencias] } }] : [])] },
      include: { lecturas: { where: { usuarioId }, select: { leidaEn: true } } },
      orderBy: [{ creadoEn: 'desc' }, { id: 'desc' }],
    });
    return items.map(({ lecturas, ...item }) => ({ ...item, leidaEn: lecturas[0]?.leidaEn ?? null }))
      .filter((item) => leida === undefined || (item.leidaEn !== null) === leida);
  }

  async marcarLeida(id: string, usuarioId: string, audiencias: readonly string[] = []) {
    const notificacion = await this.prisma.notificacion.findUnique({ where: { id } });
    if (!notificacion) throw new NotFoundException({ code: 'NOTIFICACION_NO_ENCONTRADA' });
    if (notificacion.destinatarioId !== usuarioId && (!notificacion.audiencia || !audiencias.includes(notificacion.audiencia))) {
      throw new ForbiddenException({ code: 'NOTIFICACION_SIN_PERMISO' });
    }
    return this.prisma.notificacionLectura.upsert({
      where: { notificacionId_usuarioId: { notificacionId: id, usuarioId } },
      create: { notificacionId: id, usuarioId }, update: {},
    });
  }

  async marcarTodasLeidas(usuarioId: string, audiencias: readonly string[] = []): Promise<number> {
    const pendientes = await this.listar(usuarioId, audiencias, false);
    if (pendientes.length === 0) return 0;
    await this.prisma.notificacionLectura.createMany({
      data: pendientes.map((item) => ({ notificacionId: item.id, usuarioId })),
      skipDuplicates: true,
    });
    return pendientes.length;
  }
}
