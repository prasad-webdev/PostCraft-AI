import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { CalendarStatus, NotificationType } from '@prisma/client';
import { MailerService } from '../notifications/mailer.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PlannerReminderService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PlannerReminderService.name);
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailerService: MailerService,
  ) {}

  onModuleInit() {
    if (process.env.NODE_ENV === 'test') return;
    this.timer = setInterval(() => {
      void this.processDueReminders();
    }, 60 * 1000);
  }

  onModuleDestroy() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async processDueReminders() {
    try {
      const now = new Date();
      const dueEntries = await this.prisma.calendarEntry.findMany({
        where: {
          reminderAt: { lte: now },
          status: { in: [CalendarStatus.DRAFT, CalendarStatus.SCHEDULED] },
        },
        include: {
          user: { select: { id: true, email: true } },
        },
        take: 20,
      });

      for (const entry of dueEntries) {
        const claimed = await this.prisma.calendarEntry.updateMany({
          where: { id: entry.id, reminderAt: { not: null } },
          data: { reminderAt: null },
        });
        if (claimed.count === 0) continue;

        await this.prisma.notification.create({
          data: {
            userId: entry.userId,
            type: NotificationType.REMINDER,
            title: 'Scheduled Post Reminder',
            message: `"${entry.title}" is scheduled for ${entry.scheduledFor.toLocaleString()}.`,
            actionUrl: '/planner',
          },
        });

        await this.mailerService.sendPlannerReminder(
          entry.user.email,
          entry.title,
          entry.scheduledFor,
        );
      }
    } catch (error) {
      this.logger.warn(
        `Reminder worker check skipped: ${error instanceof Error ? error.message : 'unknown'}`,
      );
    }
  }
}
