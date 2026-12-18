import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  AuthProvider,
  CreditActionType,
  PlanCode,
  Prisma,
  SubscriptionStatus,
  UserRole,
} from '@prisma/client';
import { PLAN_TIERS, UserSummary } from '@postcraft/shared';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { MailerService } from '../notifications/mailer.service';
import { ForgotPasswordDto, LoginDto, RegisterDto, ResetPasswordDto } from './dto/auth.dto';
import { GoogleProfilePayload } from './strategies/google.strategy';

const BCRYPT_ROUNDS = 12;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly mailerService?: MailerService,
  ) {}

  private async ensureFreePlan(tx: Prisma.TransactionClient) {
    return tx.plan.upsert({
      where: { code: PlanCode.FREE },
      update: {},
      create: {
        code: PlanCode.FREE,
        name: PLAN_TIERS.FREE.name,
        description: PLAN_TIERS.FREE.description,
        priceInr: PLAN_TIERS.FREE.priceInr,
        priceUsd: 0,
        monthlyCredits: PLAN_TIERS.FREE.monthlyCredits,
        features: PLAN_TIERS.FREE.features,
        sortOrder: 1,
        isActive: true,
      },
    });
  }

  private signAccessToken(user: { id: string; email: string; role: UserRole }): string {
    return this.jwtService.sign({
      sub: user.id,
      email: user.email,
      role: user.role,
    });
  }

  async getUserSummaryById(userId: string): Promise<UserSummary> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        profile: true,
        subscriptions: {
          where: { status: SubscriptionStatus.ACTIVE },
          include: { plan: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException('User account not found.');
    }

    const activePlan = user.subscriptions[0]?.plan;

    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      avatarUrl: user.profile?.avatarUrl ?? null,
      creditsBalance: user.creditsBalance,
      planCode: (activePlan?.code ?? 'FREE') as UserSummary['planCode'],
      planName: activePlan?.name ?? 'Free',
      headline: user.profile?.headline ?? null,
      createdAt: user.createdAt.toISOString(),
    };
  }

  private async createAccountWithStarterCredits(
    tx: Prisma.TransactionClient,
    params: {
      email: string;
      fullName: string;
      passwordHash?: string;
      authProvider: AuthProvider;
      googleId?: string;
      emailVerified: boolean;
      avatarUrl?: string;
      ipAddress?: string;
      userAgent?: string;
    },
  ) {
    const startingCredits = PLAN_TIERS.FREE.monthlyCredits;
    const freePlan = await this.ensureFreePlan(tx);

    const user = await tx.user.create({
      data: {
        email: params.email,
        passwordHash: params.passwordHash ?? null,
        fullName: params.fullName,
        role: UserRole.USER,
        authProvider: params.authProvider,
        googleId: params.googleId ?? null,
        emailVerified: params.emailVerified,
        creditsBalance: startingCredits,
        lastLoginAt: new Date(),
      },
    });

    await tx.userProfile.create({
      data: {
        userId: user.id,
        avatarUrl: params.avatarUrl ?? null,
      },
    });

    await tx.subscription.create({
      data: {
        userId: user.id,
        planId: freePlan.id,
        status: SubscriptionStatus.ACTIVE,
      },
    });

    await tx.usageLog.create({
      data: {
        userId: user.id,
        action: CreditActionType.SIGNUP_BONUS,
        creditsDelta: startingCredits,
        balanceAfter: startingCredits,
        description: 'Welcome AI credits granted on account creation.',
        idempotencyKey: `signup-bonus:${user.id}`,
      },
    });

    await tx.auditLog.create({
      data: {
        userId: user.id,
        action: 'USER_REGISTERED',
        entityType: 'User',
        entityId: user.id,
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
        metadata: { authProvider: params.authProvider },
      },
    });

    return user;
  }

  async register(dto: RegisterDto, ipAddress?: string, userAgent?: string) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException('An account with this email address already exists.');
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);

    const createdUser = await this.prisma.$transaction((tx) =>
      this.createAccountWithStarterCredits(tx, {
        email: normalizedEmail,
        fullName: dto.fullName.trim(),
        passwordHash,
        authProvider: AuthProvider.EMAIL,
        emailVerified: false,
        ipAddress,
        userAgent,
      }),
    );

    const accessToken = this.signAccessToken(createdUser);
    const userSummary = await this.getUserSummaryById(createdUser.id);

    return { accessToken, user: userSummary };
  }

  async login(dto: LoginDto, ipAddress?: string, userAgent?: string) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    if (!user.isActive) {
      throw new UnauthorizedException('This account has been deactivated.');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      }),
      this.prisma.auditLog.create({
        data: {
          userId: user.id,
          action: 'USER_LOGIN',
          entityType: 'User',
          entityId: user.id,
          ipAddress,
          userAgent,
          metadata: { authProvider: 'EMAIL' },
        },
      }),
    ]);

    const accessToken = this.signAccessToken(user);
    const userSummary = await this.getUserSummaryById(user.id);

    return { accessToken, user: userSummary };
  }

  async requestPasswordReset(dto: ForgotPasswordDto, ipAddress?: string) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true, email: true, isActive: true },
    });

    // Always return a uniform response so email existence is not leaked.
    if (!user || !user.isActive) {
      return {
        message: 'If an account matches that email, password reset instructions have been issued.',
      };
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: user.id },
        data: {
          passwordResetTokenHash: tokenHash,
          passwordResetExpiresAt: expiresAt,
        },
      }),
      this.prisma.auditLog.create({
        data: {
          userId: user.id,
          action: 'PASSWORD_RESET_REQUESTED',
          entityType: 'User',
          entityId: user.id,
          ipAddress,
        },
      }),
    ]);

    const frontendUrl = this.configService.get<string>('FRONTEND_URL') || 'http://localhost:3000';
    const resetUrl = `${frontendUrl}/reset-password?token=${rawToken}`;

    if (this.mailerService?.isConfigured()) {
      await this.mailerService.sendPasswordReset(user.email, resetUrl);
    } else if (this.configService.get<string>('NODE_ENV') !== 'production') {
      this.logger.log(`[DEV ONLY] Password reset link for ${user.email}: ${resetUrl}`);
    }

    return {
      message: 'If an account matches that email, password reset instructions have been issued.',
    };
  }

  async resetPassword(dto: ResetPasswordDto, ipAddress?: string) {
    const tokenHash = crypto.createHash('sha256').update(dto.token).digest('hex');
    const user = await this.prisma.user.findFirst({
      where: {
        passwordResetTokenHash: tokenHash,
        passwordResetExpiresAt: { gt: new Date() },
      },
      select: { id: true },
    });

    if (!user) {
      throw new BadRequestException('Reset token is invalid or has expired.');
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: user.id },
        data: {
          passwordHash,
          passwordResetTokenHash: null,
          passwordResetExpiresAt: null,
        },
      }),
      this.prisma.auditLog.create({
        data: {
          userId: user.id,
          action: 'PASSWORD_RESET_COMPLETED',
          entityType: 'User',
          entityId: user.id,
          ipAddress,
        },
      }),
    ]);

    return { message: 'Password has been reset successfully. You can now log in.' };
  }

  isGoogleOAuthConfigured(): boolean {
    const clientId = this.configService.get<string>('GOOGLE_CLIENT_ID');
    const clientSecret = this.configService.get<string>('GOOGLE_CLIENT_SECRET');
    return Boolean(clientId && clientSecret);
  }

  async loginWithGoogle(
    profile: GoogleProfilePayload,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const normalizedEmail = profile.email.trim().toLowerCase();

    const user = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.user.findFirst({
        where: {
          OR: [{ googleId: profile.googleId }, { email: normalizedEmail }],
        },
        include: { profile: true },
      });

      if (!existing) {
        return this.createAccountWithStarterCredits(tx, {
          email: normalizedEmail,
          fullName: profile.fullName,
          authProvider: AuthProvider.GOOGLE,
          googleId: profile.googleId,
          emailVerified: true,
          avatarUrl: profile.avatarUrl,
          ipAddress,
          userAgent,
        });
      }

      if (!existing.isActive) {
        throw new UnauthorizedException('This account has been deactivated.');
      }

      const updated = await tx.user.update({
        where: { id: existing.id },
        data: {
          googleId: existing.googleId ?? profile.googleId,
          emailVerified: true,
          lastLoginAt: new Date(),
        },
      });

      if (profile.avatarUrl && !existing.profile?.avatarUrl) {
        await tx.userProfile.upsert({
          where: { userId: existing.id },
          update: { avatarUrl: profile.avatarUrl },
          create: { userId: existing.id, avatarUrl: profile.avatarUrl },
        });
      }

      await tx.auditLog.create({
        data: {
          userId: existing.id,
          action: 'USER_LOGIN',
          entityType: 'User',
          entityId: existing.id,
          ipAddress,
          userAgent,
          metadata: { authProvider: 'GOOGLE' },
        },
      });

      return updated;
    });

    const accessToken = this.signAccessToken(user);
    const userSummary = await this.getUserSummaryById(user.id);
    return { accessToken, user: userSummary };
  }
}
