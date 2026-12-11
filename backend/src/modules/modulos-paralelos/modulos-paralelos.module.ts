import { AplicacionSolicitudesHistoricasController } from './aplicacion-solicitudes-historicas.controller';
import { AplicacionSolicitudesHistoricasService } from './aplicacion-solicitudes-historicas.service';
import { BodegaApiService } from './bodega-api.service';
import { BODEGA_API, CONSULTAS_OPERATIVAS_API } from './contracts/modulos-paralelos-api';
import { ImportacionesModule } from '../../platform/importaciones/importaciones.module';
import { ImportacionBodegaService } from './importacion-bodega.service';
import { DocumentosModule } from '../../platform/documentos/documentos.module';
import { ModelosMovimientosDocumentales } from './modelos-movimientos-documentales.service';
import { Module } from '@nestjs/common';
import { MovimientosInternosController } from './movimientos-internos.controller';
import { MovimientosInternosService } from './movimientos-internos.service';
import { BodegaController } from './bodega.controller';
import { BodegaService } from './bodega.service';
import { TraspasosResponsabilidadController } from './traspasos-responsabilidad.controller';
import { TraspasosResponsabilidadService } from './traspasos-responsabilidad.service';
import { BajasController } from './bajas.controller';
import { BajasService } from './bajas.service';
import { EntregasController } from './entregas.controller';
import { EntregasService } from './entregas.service';
import { ReportesOperativosController } from './reportes-operativos.controller';
import { ReportesOperativosService } from './reportes-operativos.service';
import { ActivosModule } from '../activos/activos.module';
import { PlatformModule } from '../../platform/platform.module';
import { EventosModulosParalelosService } from './eventos-modulos-paralelos.service';

/** Módulos de las semanas 1 y 2: no replica entidades del Núcleo de activos. */
@Module({
  imports: [ImportacionesModule, DocumentosModule, ActivosModule, PlatformModule],
  controllers: [AplicacionSolicitudesHistoricasController, MovimientosInternosController, BodegaController, TraspasosResponsabilidadController, BajasController, EntregasController, ReportesOperativosController],
  providers: [AplicacionSolicitudesHistoricasService, BodegaApiService, { provide: BODEGA_API, useExisting: BodegaApiService }, { provide: CONSULTAS_OPERATIVAS_API, useExisting: ReportesOperativosService }, ImportacionBodegaService, ModelosMovimientosDocumentales, MovimientosInternosService, BodegaService, TraspasosResponsabilidadService, BajasService, EntregasService, ReportesOperativosService, EventosModulosParalelosService],
  exports: [BODEGA_API, CONSULTAS_OPERATIVAS_API],
})
export class ModulosParalelosModule {}


