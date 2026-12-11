import { Module } from '@nestjs/common';
import { JobsService } from './jobs.service';
import { JobsWorker } from './jobs.worker';
import { AlertasModule } from '../alertas/alertas.module';
import { AuthModule } from '../auth/auth.module';
import { StorageModule } from '../storage/storage.module';
import { JobsController } from './jobs.controller';
import { RecuperacionArchivosWorker } from './recuperacion-archivos.worker';

@Module({ imports: [AlertasModule, AuthModule, StorageModule], controllers: [JobsController], providers: [JobsService, JobsWorker, RecuperacionArchivosWorker], exports: [JobsService, JobsWorker] })
export class JobsModule {}
