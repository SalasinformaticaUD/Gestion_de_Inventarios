import {
  Injectable,
  ForbiddenException,
  Logger,
  Optional,
  ServiceUnavailableException,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { Trabajo } from '@prisma/client';
import { JobsService } from './jobs.service';
import { correlationContext } from '../correlation.middleware';
import { ConfigService } from '@nestjs/config';
import { CosmosEstadoService } from '../auth/cosmos-estado.service';
import type { UsuarioCosmos } from '../auth/auth.contract';

const trabajosGlobales = new Set([
  'INVENTARIO_CONCILIAR', 'IMPORTACION_PROFESOR_PUBLICAR', 'IMPORTACION_DECIDIR_LOTE',
  'IMPORTACION_PROCESAR', 'IMPORTACION_CONSOLIDAR',
]);

export interface ContextoTrabajo {
  readonly signal: AbortSignal;
  readonly usuario?: UsuarioCosmos;
  progreso(porcentaje: number): Promise<void>;
}
export type ManejadorTrabajo = (
  trabajo: Trabajo,
  contexto: ContextoTrabajo,
) => Promise<{ resultadoArchivoId?: string } | void>;

@Injectable()
export class JobsWorker implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(JobsWorker.name);
  private readonly handlers = new Map<string, ManejadorTrabajo>();
  private readonly activos = new Set<Promise<void>>();
  private timer?: NodeJS.Timeout;
  private reclamando = false;
  private coordinadorActivo = false;
  private readonly concurrencia = 2;

  constructor(
    private readonly jobs: JobsService,
    @Optional() private readonly config?: ConfigService,
    @Optional() private readonly cosmos?: CosmosEstadoService,
  ) {}

  registrar(tipo: string, handler: ManejadorTrabajo): void {
    if (!tipo.trim() || this.handlers.has(tipo))
      throw new Error(`Manejador de trabajo duplicado o inválido: ${tipo}`);
    this.handlers.set(tipo, handler);
  }

  onApplicationBootstrap(): void {
    this.timer = setInterval(() => {
      void this.ejecutarUnaVez().catch(() =>
        this.logger.error(JSON.stringify({ event: 'job_poll_failed', codigo: 'DEPENDENCIA_JOBS_NO_DISPONIBLE' })),
      );
    }, 1_000);
    this.timer.unref();
  }

  async onModuleDestroy(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    await Promise.allSettled(this.activos);
  }

  async ejecutarUnaVez(): Promise<boolean> {
    if (
      this.reclamando ||
      this.activos.size >= this.concurrencia ||
      this.handlers.size === 0
    )
      return false;
    this.reclamando = true;
    try {
      // Reservar siempre una plaza para los documentos que espera el coordinador.
      const tipos = [...this.handlers.keys()].filter(
        (tipo) => !this.coordinadorActivo || tipo !== 'HOJAS_VIDA_AULA_GENERAR',
      );
      const trabajo = await this.jobs.reclamar(tipos);
      if (!trabajo) return false;
      const coordinador = trabajo.tipo === 'HOJAS_VIDA_AULA_GENERAR';
      if (coordinador) this.coordinadorActivo = true;
      const promise = this.procesar(trabajo).finally(() => {
        if (coordinador) this.coordinadorActivo = false;
      });
      this.activos.add(promise);
      void promise.then(
        () => this.activos.delete(promise),
        () => this.activos.delete(promise),
      );
      return true;
    } finally {
      this.reclamando = false;
    }
  }

  private async procesar(trabajo: Trabajo): Promise<void> {
    const inicio = Date.now();
    const controller = new AbortController();
    const heartbeat = setInterval(() => {
      void this.jobs
        .renovar(trabajo.id, trabajo.leaseToken!)
        .then((ok) => {
          if (!ok) controller.abort();
        })
        .catch(() => controller.abort());
    }, 20_000);
    heartbeat.unref();
    try {
      const resultado = await correlationContext.run(
        { id: trabajo.correlationId },
        async () => {
          let usuario: UsuarioCosmos | undefined;
          if (this.config?.get<boolean>('COSMOS_AUTH_REQUIRED') && trabajo.tipo !== 'ARCHIVO_ASOCIACION_RECUPERAR') {
            if (!this.cosmos) throw new ServiceUnavailableException({ codigo: 'COSMOS_JOBS_NO_CONFIGURADO' });
            usuario = await this.cosmos.consultarAutor(trabajo.autorId);
          }
          if (usuario && trabajosGlobales.has(trabajo.tipo) && !usuario.administrador) {
            throw new ForbiddenException({ codigo: 'AMBITO_GLOBAL_REQUERIDO' });
          }
          if (controller.signal.aborted) return;
          return this.handlers.get(trabajo.tipo)!(trabajo, {
            signal: controller.signal,
            usuario,
            progreso: async (porcentaje) => {
              await this.jobs.progreso(
                trabajo.id,
                trabajo.leaseToken!,
                porcentaje,
              );
            },
          });
        },
      );
      if (!controller.signal.aborted)
        await this.jobs.completar(trabajo, resultado?.resultadoArchivoId);
    } catch (error: unknown) {
      this.logger.error(
        JSON.stringify({
          event: 'job_failed',
          tipo: trabajo.tipo,
          jobId: trabajo.id,
          correlationId: trabajo.correlationId,
        }),
      );
      const respuesta =
        error &&
        typeof error === 'object' &&
        'getResponse' in error &&
        typeof error.getResponse === 'function'
          ? (error.getResponse() as { codigo?: unknown })
          : undefined;
      await this.jobs.fallar(
        trabajo,
        typeof respuesta?.codigo === 'string' ? respuesta.codigo : undefined,
        error instanceof ForbiddenException,
      );
    } finally {
      clearInterval(heartbeat);
      this.logger.log(
        JSON.stringify({
          event: 'job_finished',
          categoria: /IMPORTACION|CONCILIAR/.test(trabajo.tipo) ? 'IMPORTACION' : /GENERAR|DOCUMENTO|LAI/.test(trabajo.tipo) ? 'EXPORTACION' : 'OTRO',
          tipo: trabajo.tipo,
          jobId: trabajo.id,
          correlationId: trabajo.correlationId,
          duracionMs: Date.now() - inicio,
          leasePerdido: controller.signal.aborted,
        }),
      );
    }
  }
}
