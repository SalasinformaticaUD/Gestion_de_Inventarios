import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { AuthModule } from '../auth/auth.module';
import { JobsModule } from '../jobs/jobs.module';
import { StorageModule } from '../storage/storage.module';
import { AdaptadoresImportacionService } from './adaptadores-importacion.service';
import { ImportacionesController } from './importaciones.controller';
import { ImportacionesService } from './importaciones.service';
import { LectorXlsxService } from './lector-xlsx.service';

@Module({ imports: [AuthModule, AuditModule, JobsModule, StorageModule], controllers: [ImportacionesController],
  providers: [ImportacionesService, AdaptadoresImportacionService, LectorXlsxService], exports: [AdaptadoresImportacionService, ImportacionesService] })
export class ImportacionesModule {}
