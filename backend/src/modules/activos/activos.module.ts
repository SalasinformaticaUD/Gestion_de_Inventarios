import { SOLICITUDES_HISTORICAS_API } from './contracts/solicitudes-historicas-api';
import { SolicitudesHistoricasApiService } from './migracion/solicitudes-historicas-api.service';
import { ImportacionVerificacionesHistoricasService } from './verificaciones/importacion-verificaciones-historicas.service';
import { RevisionVerificacionesHistoricasController } from './verificaciones/revision-verificaciones-historicas.controller';
import { RevisionVerificacionesHistoricasService } from './verificaciones/revision-verificaciones-historicas.service';
import { RevisionIdentidadHistoricaController } from './migracion/revision-identidad-historica.controller';
import { RevisionIdentidadHistoricaService } from './migracion/revision-identidad-historica.service';
import { SolicitudesBajaService } from './migracion/solicitudes-baja.service';
import { RevisionBajasService } from './migracion/revision-bajas.service';
import { SolicitudesBajaController } from './migracion/solicitudes-baja.controller';
import { RevisionTraspasosService } from './migracion/revision-traspasos.service';
import { ConsultaOficialDelegadaController } from './inventarios-profesores/consulta-oficial-delegada.controller';
import { ConsultaOficialDelegadaService } from './inventarios-profesores/consulta-oficial-delegada.service';
import { SolicitudesTraspasoService } from './migracion/solicitudes-traspaso.service';
import { SolicitudesTraspasoController } from './migracion/solicitudes-traspaso.controller';
import { UbicacionPendienteService } from './migracion/ubicacion-pendiente.service';
import { UbicacionPendienteController } from './migracion/ubicacion-pendiente.controller';
import { ImportacionLaiController } from './lai/importacion-lai.controller';
import { RevisionLaiService } from './lai/revision-lai.service';
import { ImportacionLaiService } from './lai/importacion-lai.service';
import { UbicacionHistoricaService } from './lai/ubicacion-historica.service';
import { ImportacionTecnicosHistoricosService } from './hojas-vida/importacion-tecnicos-historicos.service';
import { LotesHojasVidaService } from './hojas-vida/lotes-hojas-vida.service';
import { GeneracionesHojaVidaService } from './hojas-vida/generaciones-hoja-vida.service';
import { ConciliacionInventariosWorker } from './conciliacion/conciliacion-inventarios.worker';
import { ImportacionHojasVidaService } from './hojas-vida/importacion-hojas-vida.service';
import { ModeloLaiDocumental } from './lai/modelo-lai-documental.service';
import { DocumentosHojaVidaAdapter } from './hojas-vida/documentos-hoja-vida.adapter';
import { DocumentosModule } from '../../platform/documentos/documentos.module';
import { DocumentosLaiAdapter } from './lai/documentos-lai.adapter';
import { GeneracionesLaiController } from './lai/generaciones-lai.controller';
import { GeneracionesLaiService } from './lai/generaciones-lai.service';
import { RenderizadorLaiService } from './lai/renderizador-lai.service';
import { Module } from '@nestjs/common';
import { ArchivosFotografiasController } from './grupos-similares/archivos-fotografias.controller';
import { ArchivosFotografiasService } from './grupos-similares/archivos-fotografias.service';
import { OriginalesInventariosService } from './inventarios-profesores/originales-inventarios.service';
import { StorageModule } from '../../platform/storage/storage.module';
import { ArchivosEvidenciasController } from './evidencias/archivos-evidencias.controller';
import { ArchivosEvidenciasService } from './evidencias/archivos-evidencias.service';
import { ElementosController } from './elementos/elementos.controller';
import { ElementosService } from './elementos/elementos.service';
import { UbicacionesController } from './ubicaciones/ubicaciones.controller';
import { UbicacionesService } from './ubicaciones/ubicaciones.service';
import { ProfesoresResponsablesController } from './profesores-responsables/profesores-responsables.controller';
import { ProfesoresResponsablesService } from './profesores-responsables/profesores-responsables.service';
import { InventariosProfesoresController } from './inventarios-profesores/inventarios-profesores.controller';
import { InventariosProfesoresService } from './inventarios-profesores/inventarios-profesores.service';
import { HojasVidaController } from './hojas-vida/hojas-vida.controller';
import { HojasVidaService } from './hojas-vida/hojas-vida.service';
import { LaiController } from './lai/lai.controller';
import { LaiService } from './lai/lai.service';
import { MantenimientosController } from './mantenimientos/mantenimientos.controller';
import { MantenimientosService } from './mantenimientos/mantenimientos.service';
import { ImportacionMantenimientosService } from './mantenimientos/importacion-mantenimientos.service';
import { GruposSimilaresController } from './grupos-similares/grupos-similares.controller';
import { GruposSimilaresService } from './grupos-similares/grupos-similares.service';
import { ConciliacionController } from './conciliacion/conciliacion.controller';
import { ConciliacionService } from './conciliacion/conciliacion.service';
import { ResolverConflictosService } from './conciliacion/resolver-conflictos.service';
import { ACTIVOS_API } from './contracts/activos-api';
import { ActivosApiService } from './contracts/activos-api.service';
import { AuditModule } from '../../platform/audit/audit.module';
import { AlertasModule } from '../../platform/alertas/alertas.module';
import { AuthModule } from '../../platform/auth/auth.module';
import { ImportacionesModule } from '../../platform/importaciones/importaciones.module';
import { JobsModule } from '../../platform/jobs/jobs.module';
import { ImportacionProfesoresController } from './inventarios-profesores/importacion-profesores.controller';
import { ImportacionProfesoresService } from './inventarios-profesores/importacion-profesores.service';

@Module({
  imports: [DocumentosModule, AuditModule, AlertasModule, AuthModule, ImportacionesModule, JobsModule, StorageModule],
  controllers: [SolicitudesBajaController, ConsultaOficialDelegadaController, SolicitudesTraspasoController, UbicacionPendienteController, ImportacionLaiController,
    RevisionVerificacionesHistoricasController,
    RevisionIdentidadHistoricaController,
    ArchivosFotografiasController,
    ArchivosEvidenciasController,
    ImportacionProfesoresController,
    ElementosController,
    UbicacionesController,
    ProfesoresResponsablesController,
    InventariosProfesoresController,
    HojasVidaController,
    LaiController,
    GeneracionesLaiController,
    MantenimientosController,
    GruposSimilaresController,
    ConciliacionController,
  ],
  providers: [ImportacionVerificacionesHistoricasService, SolicitudesBajaService, RevisionBajasService, RevisionTraspasosService, ConsultaOficialDelegadaService, SolicitudesTraspasoService, UbicacionPendienteService, RevisionLaiService, ImportacionLaiService, UbicacionHistoricaService,ImportacionTecnicosHistoricosService, LotesHojasVidaService, GeneracionesHojaVidaService, ConciliacionInventariosWorker, ImportacionHojasVidaService, ModeloLaiDocumental, DocumentosHojaVidaAdapter, DocumentosLaiAdapter,
    RevisionVerificacionesHistoricasService,
    RevisionIdentidadHistoricaService,
    ArchivosFotografiasService,
    OriginalesInventariosService,
    ArchivosEvidenciasService,
    ImportacionProfesoresService,
    ElementosService,
    UbicacionesService,
    ProfesoresResponsablesService,
    InventariosProfesoresService,
    HojasVidaService,
    LaiService,
    GeneracionesLaiService,
    RenderizadorLaiService,
    MantenimientosService,
    ImportacionMantenimientosService,
    GruposSimilaresService,
    ConciliacionService,
    ResolverConflictosService,
    ActivosApiService,
    SolicitudesHistoricasApiService,
    { provide: SOLICITUDES_HISTORICAS_API, useExisting: SolicitudesHistoricasApiService },
    { provide: ACTIVOS_API, useExisting: ActivosApiService },
  ],
  exports: [ACTIVOS_API, SOLICITUDES_HISTORICAS_API],
})
export class ActivosModule {}



