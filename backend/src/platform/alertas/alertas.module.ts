import { AuditModule } from '../audit/audit.module';
import { AuthModule } from '../auth/auth.module';
import { AlertasController } from './alertas.controller';
import { Module } from '@nestjs/common';
import { AlertasService } from './alertas.service';

@Module({ imports: [AuthModule, AuditModule], controllers: [AlertasController], providers: [AlertasService], exports: [AlertasService] })
export class AlertasModule {}


