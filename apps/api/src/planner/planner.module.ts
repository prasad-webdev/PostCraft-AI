import { Module } from '@nestjs/common';
import { PlannerReminderService } from './planner-reminder.service';
import { PlannerController } from './planner.controller';

@Module({
  controllers: [PlannerController],
  providers: [PlannerReminderService],
})
export class PlannerModule {}
