import { BadRequestException, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import type { Trabajo } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { JobsService } from '../../../platform/jobs/jobs.service';
import { JobsWorker, type ContextoTrabajo } from '../../../platform/jobs/jobs.worker';
import { ConciliacionService } from './conciliacion.service';

interface ResultadoConciliacion { inventarioId: string; elementoIds: string[]; procesados: number; modificados: number }
@Injectable()
export class ConciliacionInventariosWorker implements OnModuleInit {
  constructor(private readonly prisma: PrismaService, private readonly jobs: JobsService, private readonly worker: JobsWorker, private readonly servicio: ConciliacionService) {}
  onModuleInit() { this.worker.registrar('INVENTARIO_CONCILIAR', (trabajo, contexto) => this.procesar(trabajo, contexto)); }
  async solicitar(inventarioId: string, actorId: string, clave?: unknown) {
    if (clave !== undefined && (typeof clave !== 'string' || !clave.trim() || clave.length > 128)) throw new BadRequestException({ codigo: 'CLAVE_IDEMPOTENCIA_INVALIDA' });
    const inventario = await this.prisma.inventarioProfesor.findUnique({ where: { id: inventarioId }, select: { id: true } });
    if (!inventario) throw new NotFoundException({ codigo: 'INVENTARIO_NO_ENCONTRADO' });
    const trabajo = await this.jobs.encolar({ tipo: 'INVENTARIO_CONCILIAR', autorId: actorId, claveIdempotencia: `${inventarioId}:${typeof clave === 'string' ? clave.trim() : 'inicial'}`, parametros: { inventarioId } });
    return { id: trabajo.id, estado: trabajo.estado, progreso: trabajo.progreso, consulta: `/api/v1/trabajos/${trabajo.id}` };
  }
  private async procesar(trabajo: Trabajo, contexto: ContextoTrabajo) {
    const { inventarioId } = trabajo.parametros as { inventarioId: string };
    let resultado = (await this.jobs.conLease(trabajo, tx => tx.trabajo.findUniqueOrThrow({ where: { id: trabajo.id } }))).resultado as unknown as ResultadoConciliacion | null;
    if (!resultado) {
      const elementoIds = await this.servicio.elementosDeInventario(inventarioId);
      resultado = { inventarioId, elementoIds, procesados: 0, modificados: 0 };
      await this.jobs.conLease(trabajo, tx => tx.trabajo.update({ where: { id: trabajo.id }, data: { resultado: { ...resultado! } } }));
    }
    while (resultado.procesados < resultado.elementoIds.length) {
      if (contexto.signal.aborted) throw new Error('LEASE_TRABAJO_PERDIDO');
      resultado = await this.jobs.conLease(trabajo, async tx => {
        const actual = (await tx.trabajo.findUniqueOrThrow({ where: { id: trabajo.id } })).resultado as unknown as ResultadoConciliacion;
        const cambio = await this.servicio.conciliar(actual.elementoIds[actual.procesados], trabajo.autorId, tx);
        const siguiente = { ...actual, procesados: actual.procesados + 1, modificados: actual.modificados + (cambio.modificado ? 1 : 0) };
        await tx.trabajo.update({ where: { id: trabajo.id }, data: { resultado: siguiente } });
        return siguiente;
      });
      await contexto.progreso(Math.floor(100 * resultado.procesados / resultado.elementoIds.length));
    }
  }
}
