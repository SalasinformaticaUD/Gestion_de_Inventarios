import { Controller, Get, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('health')
@Controller('health')
export class HealthController {
  private readonly logger = new Logger(HealthController.name);
  private indisponible = false;
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'Estado del proceso y PostgreSQL' })
  async check(): Promise<{ status: 'ok'; database: 'ok' }> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      if (this.indisponible) this.logger.log(JSON.stringify({ event: 'dependency_recovered', dependency: 'postgresql' }));
      this.indisponible = false;
      return { status: 'ok', database: 'ok' };
    } catch {
      if (!this.indisponible) this.logger.error(JSON.stringify({ event: 'dependency_unavailable', dependency: 'postgresql' }));
      this.indisponible = true;
      throw new ServiceUnavailableException({ code: 'BASE_DATOS_NO_DISPONIBLE', message: 'PostgreSQL no está disponible' });
    }
  }
}
