import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NotificationType, PostStatus } from '@prisma/client';
import * as crypto from 'crypto';
import { decryptToken, encryptToken } from '../common/crypto/encryption.util';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class LinkedInService {
  private readonly logger = new Logger(LinkedInService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  private getEncryptionSecret(): string {
    return (
      this.configService.get<string>('ENCRYPTION_KEY')?.trim() ||
      this.configService.get<string>('JWT_SECRET')?.trim() ||
      'dev-only-encryption-secret-change-in-production'
    );
  }

  isConfigured(): boolean {
    return Boolean(
      this.configService.get<string>('LINKEDIN_CLIENT_ID')?.trim() &&
        this.configService.get<string>('LINKEDIN_CLIENT_SECRET')?.trim(),
    );
  }

  private getCallbackUrl(): string {
    return (
      this.configService.get<string>('LINKEDIN_CALLBACK_URL')?.trim() ||
      'http://localhost:4000/api/v1/linkedin/callback'
    );
  }

  createSignedState(userId: string): string {
    const exp = Date.now() + 10 * 60 * 1000;
    const nonce = crypto.randomBytes(12).toString('hex');
    const payload = `${userId}.${exp}.${nonce}`;
    const sig = crypto
      .createHmac('sha256', this.getEncryptionSecret())
      .update(payload)
      .digest('hex');
    return Buffer.from(`${payload}.${sig}`, 'utf8').toString('base64url');
  }

  verifySignedState(encodedState: string): { userId: string } {
    let decoded: string;
    try {
      decoded = Buffer.from(encodedState, 'base64url').toString('utf8');
    } catch {
      throw new BadRequestException('Invalid OAuth state encoding.');
    }

    const parts = decoded.split('.');
    if (parts.length !== 4) {
      throw new BadRequestException('Malformed LinkedIn OAuth state.');
    }

    const [userId, expStr, nonce, sig] = parts;
    const exp = Number(expStr);
    if (!userId || Number.isNaN(exp) || exp < Date.now()) {
      throw new BadRequestException('LinkedIn OAuth state has expired. Please try connecting again.');
    }

    const payload = `${userId}.${expStr}.${nonce}`;
    const expectedSig = crypto
      .createHmac('sha256', this.getEncryptionSecret())
      .update(payload)
      .digest('hex');

    const a = Buffer.from(expectedSig, 'utf8');
    const b = Buffer.from(sig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      throw new UnauthorizedException('LinkedIn OAuth state signature mismatch.');
    }

    return { userId };
  }

  async getStatus(userId: string) {
    const connection = await this.prisma.linkedInConnection.findUnique({
      where: { userId },
      select: {
        linkedinMemberId: true,
        displayName: true,
        profileEmail: true,
        avatarUrl: true,
        tokenExpiresAt: true,
        scopes: true,
        updatedAt: true,
      },
    });

    const isExpired = Boolean(
      connection?.tokenExpiresAt && connection.tokenExpiresAt.getTime() <= Date.now(),
    );

    return {
      configured: this.isConfigured(),
      connected: Boolean(connection) && !isExpired,
      expired: isExpired,
      connection,
    };
  }

  getAuthorizationUrl(userId: string): { authUrl: string } {
    const clientId = this.configService.get<string>('LINKEDIN_CLIENT_ID')?.trim();
    const clientSecret = this.configService.get<string>('LINKEDIN_CLIENT_SECRET')?.trim();
    if (!clientId || !clientSecret) {
      throw new ServiceUnavailableException(
        'LinkedIn Developer App credentials are not configured. Set LINKEDIN_CLIENT_ID and LINKEDIN_CLIENT_SECRET in .env.',
      );
    }

    const state = this.createSignedState(userId);
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: clientId,
      redirect_uri: this.getCallbackUrl(),
      state,
      scope: 'openid profile email w_member_social',
    });

    return {
      authUrl: `https://www.linkedin.com/oauth/v2/authorization?${params.toString()}`,
    };
  }

  async handleCallback(
    code: string,
    state: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const { userId } = this.verifySignedState(state);
    const clientId = this.configService.get<string>('LINKEDIN_CLIENT_ID')?.trim();
    const clientSecret = this.configService.get<string>('LINKEDIN_CLIENT_SECRET')?.trim();

    if (!clientId || !clientSecret) {
      throw new ServiceUnavailableException('LinkedIn credentials are not configured.');
    }

    const tokenBody = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: this.getCallbackUrl(),
    });

    const tokenRes = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: tokenBody.toString(),
      signal: AbortSignal.timeout(15000),
    });

    if (!tokenRes.ok) {
      const errText = await tokenRes.text().catch(() => '');
      throw new BadRequestException(`LinkedIn token exchange failed (${tokenRes.status}): ${errText.slice(0, 200)}`);
    }

    const tokenData = (await tokenRes.json()) as {
      access_token: string;
      expires_in?: number;
      refresh_token?: string;
      scope?: string;
    };

    const profileRes = await fetch('https://api.linkedin.com/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
      signal: AbortSignal.timeout(15000),
    });

    if (!profileRes.ok) {
      throw new BadRequestException('Unable to fetch LinkedIn member profile (userinfo).');
    }

    const profile = (await profileRes.json()) as {
      sub: string;
      name?: string;
      email?: string;
      picture?: string;
    };

    if (!profile.sub) {
      throw new BadRequestException('LinkedIn userinfo did not return a member ID.');
    }

    const secret = this.getEncryptionSecret();
    const encryptedAccessToken = encryptToken(tokenData.access_token, secret);
    const encryptedRefreshToken = tokenData.refresh_token
      ? encryptToken(tokenData.refresh_token, secret)
      : null;
    const tokenExpiresAt = tokenData.expires_in
      ? new Date(Date.now() + tokenData.expires_in * 1000)
      : null;
    const scopes = tokenData.scope ? tokenData.scope.split(/[\s,]+/).filter(Boolean) : ['w_member_social'];

    await this.prisma.$transaction(async (tx) => {
      await tx.linkedInConnection.upsert({
        where: { userId },
        update: {
          linkedinMemberId: profile.sub,
          displayName: profile.name || 'LinkedIn Member',
          profileEmail: profile.email || null,
          avatarUrl: profile.picture || null,
          encryptedAccessToken,
          encryptedRefreshToken,
          tokenExpiresAt,
          scopes,
        },
        create: {
          userId,
          linkedinMemberId: profile.sub,
          displayName: profile.name || 'LinkedIn Member',
          profileEmail: profile.email || null,
          avatarUrl: profile.picture || null,
          encryptedAccessToken,
          encryptedRefreshToken,
          tokenExpiresAt,
          scopes,
        },
      });

      await tx.notification.create({
        data: {
          userId,
          type: NotificationType.SUCCESS,
          title: 'LinkedIn Account Connected',
          message: `Linked ${profile.name || 'your LinkedIn profile'} for direct post publishing.`,
          actionUrl: '/writer',
        },
      });

      await tx.auditLog.create({
        data: {
          userId,
          action: 'LINKEDIN_CONNECTED',
          entityType: 'LinkedInConnection',
          ipAddress,
          userAgent,
          metadata: { linkedinMemberId: profile.sub },
        },
      });
    });

    return { connected: true, displayName: profile.name };
  }

  async disconnect(userId: string) {
    const existing = await this.prisma.linkedInConnection.findUnique({ where: { userId } });
    if (!existing) {
      return { disconnected: true };
    }

    await this.prisma.$transaction([
      this.prisma.linkedInConnection.delete({ where: { userId } }),
      this.prisma.auditLog.create({
        data: {
          userId,
          action: 'LINKEDIN_DISCONNECTED',
          entityType: 'LinkedInConnection',
        },
      }),
    ]);

    return { disconnected: true };
  }

  private async getValidAccessToken(conn: {
    id: string;
    userId: string;
    encryptedAccessToken: string;
    encryptedRefreshToken: string | null;
    tokenExpiresAt: Date | null;
  }): Promise<string> {
    const secret = this.getEncryptionSecret();
    const isNearExpiry =
      conn.tokenExpiresAt && conn.tokenExpiresAt.getTime() <= Date.now() + 2 * 60 * 1000;

    if (!isNearExpiry) {
      return decryptToken(conn.encryptedAccessToken, secret);
    }

    if (!conn.encryptedRefreshToken) {
      throw new UnauthorizedException(
        'Your LinkedIn authorization has expired. Please reconnect your LinkedIn account in Settings.',
      );
    }

    const clientId = this.configService.get<string>('LINKEDIN_CLIENT_ID')?.trim();
    const clientSecret = this.configService.get<string>('LINKEDIN_CLIENT_SECRET')?.trim();
    if (!clientId || !clientSecret) {
      throw new ServiceUnavailableException('LinkedIn credentials are not configured.');
    }

    const refreshToken = decryptToken(conn.encryptedRefreshToken, secret);
    const body = new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
      client_id: clientId,
      client_secret: clientSecret,
    });

    const res = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
      signal: AbortSignal.timeout(15000),
    });

    if (!res.ok) {
      throw new UnauthorizedException(
        'Your LinkedIn session expired and could not be refreshed. Please reconnect in Settings.',
      );
    }

    const refreshed = (await res.json()) as {
      access_token: string;
      expires_in?: number;
      refresh_token?: string;
    };

    await this.prisma.linkedInConnection.update({
      where: { id: conn.id },
      data: {
        encryptedAccessToken: encryptToken(refreshed.access_token, secret),
        ...(refreshed.refresh_token
          ? { encryptedRefreshToken: encryptToken(refreshed.refresh_token, secret) }
          : {}),
        tokenExpiresAt: refreshed.expires_in
          ? new Date(Date.now() + refreshed.expires_in * 1000)
          : null,
      },
    });

    return refreshed.access_token;
  }

  async publishPost(
    userId: string,
    params: { text: string; postId?: string; visibility?: 'PUBLIC' | 'CONNECTIONS' },
  ) {
    const conn = await this.prisma.linkedInConnection.findUnique({ where: { userId } });
    if (!conn) {
      throw new BadRequestException(
        'No LinkedIn account linked. Connect your LinkedIn account in Settings first.',
      );
    }

    if (params.postId) {
      const post = await this.prisma.post.findFirst({ where: { id: params.postId, userId } });
      if (!post) throw new NotFoundException('Target post draft not found.');
    }

    const accessToken = await this.getValidAccessToken(conn);
    const visibility = params.visibility || 'PUBLIC';

    const res = await fetch('https://api.linkedin.com/rest/posts', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'LinkedIn-Version': '202405',
        'X-Restli-Protocol-Version': '2.0.0',
      },
      signal: AbortSignal.timeout(20000),
      body: JSON.stringify({
        author: `urn:li:person:${conn.linkedinMemberId}`,
        commentary: params.text,
        visibility,
        distribution: {
          feedDistribution: 'MAIN_FEED',
          targetEntities: [],
          thirdPartyDistributionChannels: [],
        },
        lifecycleState: 'PUBLISHED',
        isReshareDisabledByAuthor: false,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      this.logger.warn(`LinkedIn publish failed (${res.status}): ${errText.slice(0, 300)}`);
      throw new BadRequestException(
        `LinkedIn rejected the post (${res.status}). Ensure your LinkedIn app has "Share on LinkedIn" (w_member_social) enabled. ${errText.slice(0, 150)}`,
      );
    }

    const linkedinPostUrn = res.headers.get('x-restli-id') || null;

    await this.prisma.$transaction(async (tx) => {
      if (params.postId) {
        await tx.post.update({
          where: { id: params.postId },
          data: { status: PostStatus.PUBLISHED },
        });
      }

      await tx.notification.create({
        data: {
          userId,
          type: NotificationType.SUCCESS,
          title: 'Published to LinkedIn',
          message: 'Your post was published directly to LinkedIn.',
          actionUrl: '/writer',
        },
      });

      await tx.auditLog.create({
        data: {
          userId,
          action: 'LINKEDIN_POST_PUBLISHED',
          entityType: 'Post',
          entityId: params.postId || undefined,
          metadata: { linkedinPostUrn, visibility },
        },
      });
    });

    return {
      published: true,
      linkedinPostUrn,
      visibility,
    };
  }

  async syncAuthorizedProfile(userId: string): Promise<{
    synced: boolean;
    reason?: string;
    displayName?: string;
    profileEmail?: string | null;
    avatarUrl?: string | null;
    locale?: string | null;
    emailVerified?: boolean;
    scopes?: string[];
    syncedAt?: string;
  }> {
    const connection = await this.prisma.linkedInConnection.findUnique({ where: { userId } });
    if (!connection) {
      return { synced: false, reason: 'LinkedIn OAuth is not connected yet.' };
    }
    if (connection.tokenExpiresAt && connection.tokenExpiresAt.getTime() <= Date.now()) {
      return { synced: false, reason: 'LinkedIn OAuth token expired. Reconnect in Settings.' };
    }

    try {
      const accessToken = decryptToken(connection.encryptedAccessToken, this.getEncryptionSecret());
      const profileRes = await fetch('https://api.linkedin.com/v2/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(10000),
      });

      if (!profileRes.ok) {
        return {
          synced: false,
          reason: `LinkedIn userinfo returned HTTP ${profileRes.status}.`,
        };
      }

      const info = (await profileRes.json()) as {
        sub?: string;
        name?: string;
        email?: string;
        email_verified?: boolean;
        picture?: string;
        locale?: { country?: string; language?: string } | string;
      };

      const localeStr =
        typeof info.locale === 'string'
          ? info.locale
          : info.locale
            ? [info.locale.language, info.locale.country].filter(Boolean).join('-')
            : null;

      const updated = await this.prisma.linkedInConnection.update({
        where: { userId },
        data: {
          displayName: info.name?.trim() || connection.displayName,
          profileEmail: info.email?.trim() || connection.profileEmail,
          avatarUrl: info.picture?.trim() || connection.avatarUrl,
        },
      });

      return {
        synced: true,
        displayName: updated.displayName,
        profileEmail: updated.profileEmail,
        avatarUrl: updated.avatarUrl,
        locale: localeStr,
        emailVerified: Boolean(info.email_verified),
        scopes: updated.scopes,
        syncedAt: updated.updatedAt.toISOString(),
      };
    } catch (err) {
      this.logger.warn(`LinkedIn userinfo sync failed for ${userId}: ${(err as Error).message}`);
      return {
        synced: false,
        reason: 'Could not reach LinkedIn API right now; showing last saved connection snapshot.',
      };
    }
  }
}
