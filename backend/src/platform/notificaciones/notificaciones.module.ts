import { AuthModule } from '../auth/auth.module';
import { NotificacionesController } from './notificaciones.controller';
import { Module } from '@nestjs/common';
import { NotificacionesService } from './notificaciones.service';

@Module({ imports: [AuthModule], controllers: [NotificacionesController], providers: [NotificacionesService], exports: [NotificacionesService] })
export class NotificacionesModule {}


