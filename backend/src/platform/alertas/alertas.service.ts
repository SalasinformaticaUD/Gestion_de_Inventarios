import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { CondicionAlerta, FiltroAlertas } from './alertas.contract';

export type TipoAlertaConciliacion = 'RESPONSABLE_SIN_COINCIDENCIAS' | 'RESPONSABLE_MULTIPLE' | 'CONFLICTO_TEMPORAL';

@Injectable()
export class AlertasService {
  constructor(private readonly prisma: PrismaService) {}

  async publicar(entrada: CondicionAlerta, tx?: Prisma.TransactionClient) {
    if (!entrada.clave.trim() || !entrada.tipo.trim() || !entrada.severidad.trim() ||
      !entrada.recursoTipo.trim() || !entrada.recursoId.trim() || !entrada.ambito.trim()) {
      throw new BadRequestException({ code: 'ALERTA_INVALIDA' });
    }
    const db = tx ?? this.prisma;
    return db.alertaCondicion.upsert({
      where: { clave: entrada.clave },
      create: { ...entrada, estado: 'ABIERTA' },
      update: { tipo: entrada.tipo, severidad: entrada.severidad, recursoTipo: entrada.recursoTipo,
        recursoId: entrada.recursoId, ambito: entrada.ambito, detalle: entrada.detalle,
        estado: 'ABIERTA', resueltaEn: null, resueltaPor: null },
    });
  }

  async resolver(clave: string, actorId: string, tx?: Prisma.TransactionClient): Promise<void> {
    if (!actorId.trim()) throw new BadRequestException({ code: 'ACTOR_REQUERIDO' });
    const db = tx ?? this.prisma;
    const resultado = await db.alertaCondicion.updateMany({
      where: { clave, estado: 'ABIERTA' },
      data: { estado: 'RESUELTA', resueltaEn: new Date(), resueltaPor: actorId },
    });
    if (resultado.count === 0 && !await db.alertaCondicion.findUnique({ where: { clave } })) {
      throw new NotFoundException({ code: 'ALERTA_NO_ENCONTRADA' });
    }
  }

  async listar(filtro: FiltroAlertas = {}) {
    return this.prisma.alertaCondicion.findMany({
      where: { estado: filtro.estado, tipo: filtro.tipo, severidad: filtro.severidad, ambito: filtro.ambito },
      orderBy: [{ creadaEn: 'desc' }, { id: 'desc' }],
    });
  }

  async sincronizarConciliacion(
    elementoId: string, tipo: TipoAlertaConciliacion | null, ambito: string,
    detalle: Prisma.InputJsonObject, actorId: string, tx?: Prisma.TransactionClient,
  ): Promise<void> {
    const db = tx ?? this.prisma;
    const tipos: TipoAlertaConciliacion[] = ['RESPONSABLE_SIN_COINCIDENCIAS', 'RESPONSABLE_MULTIPLE', 'CONFLICTO_TEMPORAL'];
    await db.alertaCondicion.updateMany({
      where: { recursoTipo: 'Elemento', recursoId: elementoId, tipo: { in: tipos.filter((item) => item !== tipo) }, estado: 'ABIERTA' },
      data: { estado: 'RESUELTA', resueltaEn: new Date(), resueltaPor: actorId },
    });
    if (tipo === null) return;
    const clave = `conciliacion:${elementoId}:${tipo}`;
    await db.alertaCondicion.upsert({
      where: { clave },
      create: { clave, tipo, severidad: tipo === 'CONFLICTO_TEMPORAL' ? 'ALTA' : 'MEDIA',
        recursoTipo: 'Elemento', recursoId: elementoId, ambito, detalle, estado: 'ABIERTA' },
      update: { ambito, detalle, estado: 'ABIERTA', resueltaEn: null, resueltaPor: null },
    });
  }
}
