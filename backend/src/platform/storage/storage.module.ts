import { Module } from '@nestjs/common';
import { POLITICA_ACCESO_ARCHIVO } from './storage.contract';
import { StorageService } from './storage.service';
import { PoliticaArchivoCosmosService } from './politica-archivo-cosmos.service';
import { ArchivosController } from './archivos.controller';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  controllers: [ArchivosController],
  providers: [StorageService, { provide: POLITICA_ACCESO_ARCHIVO, useClass: PoliticaArchivoCosmosService }],
  exports: [StorageService, POLITICA_ACCESO_ARCHIVO],
})
export class StorageModule {}
