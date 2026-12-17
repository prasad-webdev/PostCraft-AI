import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { MaintenanceInterceptor } from './common/maintenance/maintenance.interceptor';
import { MaintenanceModule } from './common/maintenance/maintenance.module';
import { SitePagesModule } from './pages/site-pages.module';
import { AdminModule } from './admin/admin.module';
import { AIModule } from './ai/ai.module';
import { AIWriterModule } from './ai-writer/ai-writer.module';
import { AnalyzerModule } from './analyzer/analyzer.module';
import { AuthModule } from './auth/auth.module';
import { BillingModule } from './billing/billing.module';
import { BrandStudioModule } from './brand-studio/brand-studio.module';
import { CarouselModule } from './carousel/carousel.module';
import { FormatterModule } from './formatter/formatter.module';
import { HealthModule } from './health/health.module';
import { ImageStudioModule } from './image-studio/image-studio.module';
import { LibraryModule } from './library/library.module';
import { LinkedInModule } from './linkedin/linkedin.module';
import { NotificationsModule } from './notifications/notifications.module';
import { PlannerModule } from './planner/planner.module';
import { PostsModule } from './posts/posts.module';
import { PrismaModule } from './prisma/prisma.module';
import { TemplatesModule } from './templates/templates.module';
import { UploadModule } from './upload/upload.module';
import { UsageModule } from './usage/usage.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60000,
        limit: 120,
      },
    ]),
    PrismaModule,
    MaintenanceModule,
    SitePagesModule,
    UploadModule,
    UsageModule,
    AIModule,
    HealthModule,
    AuthModule,
    UsersModule,
    PostsModule,
    AIWriterModule,
    FormatterModule,
    ImageStudioModule,
    CarouselModule,
    LibraryModule,
    PlannerModule,
    AnalyzerModule,
    BrandStudioModule,
    TemplatesModule,
    BillingModule,
    NotificationsModule,
    AdminModule,
    LinkedInModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: MaintenanceInterceptor,
    },
  ],
})
export class AppModule {}
