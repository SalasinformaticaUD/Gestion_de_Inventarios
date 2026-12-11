import { DocumentosModule } from './documentos/documentos.module';
import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { HealthController } from './health.controller';
import { StorageModule } from './storage/storage.module';
import { AuditModule } from './audit/audit.module';
import { CorrelationMiddleware } from './correlation.middleware';
import { NotificacionesModule } from './notificaciones/notificaciones.module';
import { AlertasModule } from './alertas/alertas.module';
import { JobsModule } from './jobs/jobs.module';
import { AuthModule } from './auth/auth.module';
import { ImportacionesModule } from './importaciones/importaciones.module';

@Module({ imports: [DocumentosModule, StorageModule, AuditModule, NotificacionesModule, AlertasModule, JobsModule, AuthModule, ImportacionesModule], controllers: [HealthController], exports: [DocumentosModule, StorageModule, AuditModule, NotificacionesModule, AlertasModule, JobsModule, AuthModule, ImportacionesModule] })
export class PlatformModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(CorrelationMiddleware).forRoutes('*');
  }
}
