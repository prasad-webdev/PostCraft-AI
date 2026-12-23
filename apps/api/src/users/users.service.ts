import { Injectable } from '@nestjs/common';
import { SubscriptionStatus } from '@prisma/client';
import { DashboardOverview } from '@postcraft/shared';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from '../auth/auth.service';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authService: AuthService,
  ) {}

  async getDashboardOverview(userId: string): Promise<DashboardOverview> {
    const [
      userSummary,
      totalPosts,
      generatedImages,
      carouselProjects,
      scheduledEntries,
      recentPosts,
      recentImages,
      recentCarousels,
      recentUsage,
      suggestedTemplates,
      activeSubscription,
    ] = await Promise.all([
      this.authService.getUserSummaryById(userId),
      this.prisma.post.count({ where: { userId, isArchived: false } }),
      this.prisma.image.count({ where: { userId, isArchived: false } }),
      this.prisma.carousel.count({ where: { userId, isArchived: false } }),
      this.prisma.calendarEntry.count({ where: { userId } }),
      this.prisma.post.findMany({
        where: { userId, isArchived: false },
        orderBy: { updatedAt: 'desc' },
        take: 4,
        select: { id: true, title: true, status: true, updatedAt: true },
      }),
      this.prisma.image.findMany({
        where: { userId, isArchived: false },
        orderBy: { updatedAt: 'desc' },
        take: 3,
        select: { id: true, title: true, updatedAt: true },
      }),
      this.prisma.carousel.findMany({
        where: { userId, isArchived: false },
        orderBy: { updatedAt: 'desc' },
        take: 3,
        select: { id: true, title: true, updatedAt: true },
      }),
      this.prisma.usageLog.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 6,
        select: { id: true, action: true, creditsDelta: true, createdAt: true },
      }),
      this.prisma.template.findMany({
        where: { isPublic: true },
        orderBy: [{ isFeatured: 'desc' }, { usageCount: 'desc' }],
        take: 4,
        select: { id: true, title: true, category: true, description: true, type: true },
      }),
      this.prisma.subscription.findFirst({
        where: { userId, status: SubscriptionStatus.ACTIVE },
        include: { plan: true },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const recentProjects = [
      ...recentPosts.map((p) => ({
        id: p.id,
        type: 'POST' as const,
        title: p.title,
        status: p.status,
        updatedAt: p.updatedAt.toISOString(),
      })),
      ...recentImages.map((img) => ({
        id: img.id,
        type: 'IMAGE' as const,
        title: img.title,
        status: 'SAVED',
        updatedAt: img.updatedAt.toISOString(),
      })),
      ...recentCarousels.map((c) => ({
        id: c.id,
        type: 'CAROUSEL' as const,
        title: c.title,
        status: 'ACTIVE',
        updatedAt: c.updatedAt.toISOString(),
      })),
    ]
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, 6);

    return {
      user: userSummary,
      stats: {
        totalPosts,
        generatedImages,
        carouselProjects,
        scheduledEntries,
      },
      recentProjects,
      recentActivity: recentUsage.map((log) => ({
        id: log.id,
        action: log.action,
        creditsDelta: log.creditsDelta,
        createdAt: log.createdAt.toISOString(),
      })),
      suggestedTemplates: suggestedTemplates.map((tpl) => ({
        id: tpl.id,
        title: tpl.title,
        category: tpl.category,
        description: tpl.description,
        type: tpl.type,
      })),
      subscription: {
        planCode: (activeSubscription?.plan.code ?? 'FREE') as DashboardOverview['subscription']['planCode'],
        planName: activeSubscription?.plan.name ?? 'Free',
        status: activeSubscription?.status ?? 'ACTIVE',
        monthlyCredits: activeSubscription?.plan.monthlyCredits ?? 25,
        creditsBalance: userSummary.creditsBalance,
        currentPeriodEnd: activeSubscription?.currentPeriodEnd?.toISOString() ?? null,
      },
    };
  }

  async getProfile(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        creditsBalance: true,
        createdAt: true,
        profile: true,
      },
    });
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const { fullName, ...rawFields } = dto;
    const cleanStr = (val?: string | null) =>
      val === undefined ? undefined : val === null || val.trim() === '' ? null : val.trim();

    const profileFields = {
      ...(rawFields.avatarUrl !== undefined ? { avatarUrl: cleanStr(rawFields.avatarUrl) } : {}),
      ...(rawFields.headline !== undefined ? { headline: cleanStr(rawFields.headline) } : {}),
      ...(rawFields.bio !== undefined ? { bio: cleanStr(rawFields.bio) } : {}),
      ...(rawFields.industry !== undefined ? { industry: cleanStr(rawFields.industry) } : {}),
      ...(rawFields.roleTitle !== undefined ? { roleTitle: cleanStr(rawFields.roleTitle) } : {}),
      ...(rawFields.linkedinUrl !== undefined ? { linkedinUrl: cleanStr(rawFields.linkedinUrl) } : {}),
      ...(rawFields.instagramHandle !== undefined
        ? {
            instagramHandle: cleanStr(
              rawFields.instagramHandle
                ?.trim()
                .replace(/^(?:https?:\/\/)?(?:www\.|m\.)?instagram\.com\//i, '')
                .split(/[/?#]/)[0]
                ?.replace(/^@+/, ''),
            ),
          }
        : {}),
      ...(rawFields.whatsappNumber !== undefined
        ? { whatsappNumber: cleanStr(rawFields.whatsappNumber) }
        : {}),
      ...(rawFields.githubUsername !== undefined
        ? {
            githubUsername: cleanStr(
              rawFields.githubUsername
                ?.trim()
                .replace(/^(?:https?:\/\/)?(?:www\.)?github\.com\//i, '')
                .split(/[/?#]/)[0]
                ?.replace(/^@+/, ''),
            ),
          }
        : {}),
      ...(rawFields.websiteUrl !== undefined ? { websiteUrl: cleanStr(rawFields.websiteUrl) } : {}),
      ...(rawFields.location !== undefined ? { location: cleanStr(rawFields.location) } : {}),
      ...(rawFields.preferredLang !== undefined ? { preferredLang: rawFields.preferredLang } : {}),
      ...(rawFields.timezone !== undefined ? { timezone: rawFields.timezone } : {}),
    };

    await this.prisma.$transaction(async (tx) => {
      if (fullName && fullName.trim()) {
        await tx.user.update({
          where: { id: userId },
          data: { fullName: fullName.trim() },
        });
      }
      await tx.userProfile.upsert({
        where: { userId },
        update: profileFields,
        create: {
          userId,
          ...profileFields,
        },
      });
    });
    return this.getProfile(userId);
  }

  async deleteAccount(userId: string) {
    await this.prisma.$transaction(async (tx) => {
      await tx.auditLog.create({
        data: {
          action: 'ACCOUNT_DELETED',
          entityType: 'User',
          entityId: userId,
        },
      });
      await tx.user.delete({
        where: { id: userId },
      });
    });
    return { deleted: true, message: 'Your account and associated personal data have been deleted.' };
  }
}
