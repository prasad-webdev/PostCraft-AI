import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  async onModuleInit() {
    try {
      await this.$connect();
      this.logger.log('Connected to PostgreSQL via Prisma');
    } catch (error) {
      this.logger.warn(
        `Initial PostgreSQL connection failed (${error instanceof Error ? error.message : 'unknown'}). Ensure database is running.`,
      );
    }
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
