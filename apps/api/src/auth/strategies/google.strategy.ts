import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Profile, Strategy, VerifyCallback } from 'passport-google-oauth20';

export interface GoogleProfilePayload {
  googleId: string;
  email: string;
  fullName: string;
  avatarUrl?: string;
}

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(configService: ConfigService) {
    super({
      clientID: configService.get<string>('GOOGLE_CLIENT_ID') || 'unconfigured-client-id',
      clientSecret: configService.get<string>('GOOGLE_CLIENT_SECRET') || 'unconfigured-client-secret',
      callbackURL:
        configService.get<string>('GOOGLE_CALLBACK_URL') ||
        'http://localhost:4000/api/v1/auth/google/callback',
      scope: ['email', 'profile'],
    });
  }

  validate(
    _accessToken: string,
    _refreshToken: string,
    profile: Profile,
    done: VerifyCallback,
  ): void {
    const primaryEmail = profile.emails?.[0]?.value;
    if (!primaryEmail) {
      return done(new Error('Google account did not return an email address.'), false);
    }

    const fullName =
      profile.displayName?.trim() ||
      [profile.name?.givenName, profile.name?.familyName].filter(Boolean).join(' ').trim() ||
      primaryEmail.split('@')[0];

    const payload: GoogleProfilePayload = {
      googleId: profile.id,
      email: primaryEmail.toLowerCase(),
      fullName,
      avatarUrl: profile.photos?.[0]?.value,
    };

    done(null, payload);
  }
}
