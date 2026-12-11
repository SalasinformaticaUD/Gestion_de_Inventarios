import { ModelosDocumentalesService } from './modelos-documentales.service';
import { GeneracionesDocumentalesService } from './generaciones-documentales.service';
import { RenderizadorOfficeService } from './renderizador-office.service';
import { JobsModule } from '../jobs/jobs.module';
import { PlantillasService } from './plantillas.service';
import { PlantillasController } from './plantillas.controller';
import { StorageModule } from '../storage/storage.module';
import { AuditModule } from '../audit/audit.module';
import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DocumentosService } from './documentos.service';
import { DocumentosController } from './documentos.controller';
@Module({ imports: [JobsModule, AuthModule, StorageModule, AuditModule], controllers: [DocumentosController, PlantillasController], providers: [ModelosDocumentalesService, GeneracionesDocumentalesService, RenderizadorOfficeService, DocumentosService, PlantillasService], exports: [DocumentosService, ModelosDocumentalesService] })
export class DocumentosModule {}


