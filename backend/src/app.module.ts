import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { validateEnvironment } from './config/environment';
import { PlatformModule } from './platform/platform.module';
import { ActivosModule } from './modules/activos/activos.module';
import { ModulosParalelosModule } from './modules/modulos-paralelos/modulos-paralelos.module';
import { PrismaModule } from './prisma/prisma.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true, validate: validateEnvironment }), PrismaModule, PlatformModule, ActivosModule, ModulosParalelosModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
