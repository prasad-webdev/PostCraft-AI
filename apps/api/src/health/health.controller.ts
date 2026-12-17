import { Controller, Get, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import Redis from 'ioredis';
import { MaintenanceService } from '../common/maintenance/maintenance.service';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly configService?: ConfigService,
    @Optional() private readonly maintenanceService?: MaintenanceService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Check API, PostgreSQL, and Redis health status' })
  async check() {
    let database = 'disconnected';
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      database = 'connected';
    } catch {
      database = 'disconnected';
    }

    let redis = 'not_checked';
    if (this.configService) {
      const host = this.configService.get<string>('REDIS_HOST') || 'localhost';
      const port = Number(this.configService.get<string>('REDIS_PORT') || 6380);
      const password = this.configService.get<string>('REDIS_PASSWORD') || undefined;
      const client = new Redis({
        host,
        port,
        password,
        lazyConnect: true,
        connectTimeout: 1500,
        maxRetriesPerRequest: 0,
      });
      try {
        await client.connect();
        await client.ping();
        redis = 'connected';
      } catch {
        redis = 'disconnected';
      } finally {
        client.disconnect();
      }
    }

    return {
      status: database === 'connected' ? 'ok' : 'degraded',
      service: 'postcraft-api',
      version: '1.0.0',
      database,
      redis,
      timestamp: new Date().toISOString(),
    };
  }

  @Get('maintenance')
  @ApiOperation({ summary: 'Get public website maintenance mode status' })
  async getMaintenanceStatus() {
    if (!this.maintenanceService) {
      return {
        enabled: false,
        title: 'Scheduled Platform Maintenance',
        message: 'PostCraft AI is operating normally.',
        estimatedBackAt: null,
      };
    }
    return this.maintenanceService.getState(true);
  }
}
