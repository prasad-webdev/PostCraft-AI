import { Global, Module } from '@nestjs/common';
import { MailerService } from './mailer.service';
import { NotificationsController } from './notifications.controller';

@Global()
@Module({
  controllers: [NotificationsController],
  providers: [MailerService],
  exports: [MailerService],
})
export class NotificationsModule {}
