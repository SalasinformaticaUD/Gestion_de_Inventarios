import { Injectable, OnModuleInit } from '@nestjs/common';
import { JobsWorker } from './jobs.worker';
import { JobsService } from './jobs.service';
import { StorageService } from '../storage/storage.service';

@Injectable()
export class RecuperacionArchivosWorker implements OnModuleInit {
  constructor(private readonly worker: JobsWorker, private readonly jobs: JobsService, private readonly storage: StorageService) {}
  onModuleInit(): void {
    this.worker.registrar('ARCHIVO_ASOCIACION_RECUPERAR', async (trabajo) => {
      await this.jobs.conLease(trabajo, async (tx) => {
        const resultado = await this.storage.recuperarAsociacion(trabajo.parametros);
        await tx.trabajo.update({ where: { id: trabajo.id }, data: {
          parametros: { ...(trabajo.parametros as Record<string, string>), resultado },
        } });
      });
    });
  }
}
