import { Global, Module } from '@nestjs/common';
import { CreditsService } from './credits.service';
import { UsageController } from './usage.controller';

@Global()
@Module({
  controllers: [UsageController],
  providers: [CreditsService],
  exports: [CreditsService],
})
export class UsageModule {}
