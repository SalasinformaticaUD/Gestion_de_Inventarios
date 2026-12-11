import { Module } from '@nestjs/common';
import { CosmosJwtService } from './cosmos-jwt.service';
import { CosmosJwtGuard } from './cosmos-jwt.guard';
import { PermisosGuard } from './permisos.guard';
import { AutorizacionCosmosService } from './autorizacion-cosmos.service';
import { BodegaAmbitoGuard } from './bodega-ambito.guard';
import { ActorActualGuard } from './actor-actual.guard';
import { CosmosAsignacionesService } from './cosmos-asignaciones.service';
import { SesionController } from './sesion.controller';
import { AdministradorGlobalGuard } from './administrador-global.guard';
import { CosmosEstadoService } from './cosmos-estado.service';
@Module({ controllers: [SesionController], providers: [CosmosEstadoService, CosmosJwtService, CosmosJwtGuard, PermisosGuard, AutorizacionCosmosService, BodegaAmbitoGuard, ActorActualGuard, AdministradorGlobalGuard, CosmosAsignacionesService], exports: [CosmosEstadoService, CosmosJwtService, CosmosJwtGuard, PermisosGuard, AutorizacionCosmosService, BodegaAmbitoGuard, ActorActualGuard, AdministradorGlobalGuard, CosmosAsignacionesService] })
export class AuthModule {}
