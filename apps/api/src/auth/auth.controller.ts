import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request, Response } from 'express';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/auth.decorator';
import { AuthService } from './auth.service';
import { ForgotPasswordDto, LoginDto, RegisterDto, ResetPasswordDto } from './dto/auth.dto';
import { GoogleAuthGuard } from './guards/google-auth.guard';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { GoogleProfilePayload } from './strategies/google.strategy';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {}

  private getCookieOptions() {
    const isProduction = this.configService.get<string>('NODE_ENV') === 'production';
    const frontendUrl = this.configService.get<string>('FRONTEND_URL') || '';
    const isCrossSiteHttps = isProduction || frontendUrl.startsWith('https://');
    return {
      httpOnly: true,
      sameSite: (isCrossSiteHttps ? 'none' : 'lax') as 'none' | 'lax',
      secure: isCrossSiteHttps,
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/',
    };
  }

  private setAuthCookie(res: Response, token: string) {
    res.cookie('postcraft_token', token, this.getCookieOptions());
  }

  @Post('register')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: 'Register a new user account with email and password' })
  async register(
    @Body() dto: RegisterDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.register(dto, req.ip, req.headers['user-agent']);
    this.setAuthCookie(res, result.accessToken);
    return result;
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  @ApiOperation({ summary: 'Authenticate with email and password' })
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(dto, req.ip, req.headers['user-agent']);
    this.setAuthCookie(res, result.accessToken);
    return result;
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Clear session authentication cookie' })
  logout(@Res({ passthrough: true }) res: Response) {
    const opts = this.getCookieOptions();
    res.clearCookie('postcraft_token', {
      path: '/',
      sameSite: opts.sameSite,
      secure: opts.secure,
    });
    return { message: 'Logged out successfully.' };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get the currently authenticated user profile summary' })
  async me(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.getUserSummaryById(user.id);
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @ApiOperation({ summary: 'Request a password reset email/token' })
  async forgotPassword(@Body() dto: ForgotPasswordDto, @Req() req: Request) {
    return this.authService.requestPasswordReset(dto, req.ip);
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @ApiOperation({ summary: 'Reset password using a valid reset token' })
  async resetPassword(@Body() dto: ResetPasswordDto, @Req() req: Request) {
    return this.authService.resetPassword(dto, req.ip);
  }

  @Get('providers')
  @ApiOperation({ summary: 'Check which optional OAuth providers are configured' })
  getProviders() {
    return {
      google: this.authService.isGoogleOAuthConfigured(),
    };
  }

  @Get('google')
  @UseGuards(GoogleAuthGuard)
  @ApiOperation({ summary: 'Initiate Google OAuth authentication flow' })
  googleAuth() {
    // Passport GoogleAuthGuard redirects to Google OAuth consent screen.
  }

  @Get('google/callback')
  @UseGuards(GoogleAuthGuard)
  @ApiOperation({ summary: 'Handle Google OAuth callback and issue session cookie' })
  async googleCallback(@Req() req: Request, @Res() res: Response) {
    const frontendUrl = this.configService.get<string>('FRONTEND_URL') || 'http://localhost:3000';
    try {
      const profile = req.user as GoogleProfilePayload;
      const result = await this.authService.loginWithGoogle(
        profile,
        req.ip,
        req.headers['user-agent'],
      );
      this.setAuthCookie(res, result.accessToken);
      return res.redirect(`${frontendUrl}/dashboard`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Google authentication failed.';
      return res.redirect(`${frontendUrl}/login?oauth_error=${encodeURIComponent(message)}`);
    }
  }
}
