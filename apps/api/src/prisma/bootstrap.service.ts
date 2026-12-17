import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PlanCode } from '@prisma/client';
import { PLAN_TIERS } from '@postcraft/shared';
import { PrismaService } from './prisma.service';

@Injectable()
export class BootstrapService implements OnModuleInit {
  private readonly logger = new Logger(BootstrapService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    try {
      const planCount = await this.prisma.plan.count();
      if (planCount >= 4) return;

      const plans = [
        { ...PLAN_TIERS.FREE, priceUsd: 0, sortOrder: 1 },
        { ...PLAN_TIERS.STARTER, priceUsd: 3, sortOrder: 2 },
        { ...PLAN_TIERS.PRO, priceUsd: 7, sortOrder: 3 },
        { ...PLAN_TIERS.CREATOR, priceUsd: 13, sortOrder: 4 },
      ];

      for (const plan of plans) {
        await this.prisma.plan.upsert({
          where: { code: plan.code as PlanCode },
          update: {},
          create: {
            code: plan.code as PlanCode,
            name: plan.name,
            description: plan.description,
            priceInr: plan.priceInr,
            priceUsd: plan.priceUsd,
            monthlyCredits: plan.monthlyCredits,
            features: plan.features,
            sortOrder: plan.sortOrder,
            isActive: true,
          },
        });
      }
      this.logger.log('Bootstrapped default subscription plans in database.');
    } catch {
      // Database may not be available in unit test / offline mode
    }
  }
}
