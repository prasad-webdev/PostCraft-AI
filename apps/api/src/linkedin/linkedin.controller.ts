import {
  Body,
  Controller,
  Delete,
  Get,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { Request, Response } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/auth.decorator';
import { LinkedInService } from './linkedin.service';

class PublishLinkedInDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(3000)
  text!: string;

  @IsOptional()
  @IsUUID()
  postId?: string;

  @IsOptional()
  @IsIn(['PUBLIC', 'CONNECTIONS'])
  visibility?: 'PUBLIC' | 'CONNECTIONS';
}

@ApiTags('LinkedIn Integration')
@Controller('linkedin')
export class LinkedInController {
  constructor(
    private readonly linkedInService: LinkedInService,
    private readonly configService: ConfigService,
  ) {}

  @Get('status')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Check LinkedIn Developer App config & user connection status' })
  getStatus(@CurrentUser() user: AuthenticatedUser) {
    return this.linkedInService.getStatus(user.id);
  }

  @Get('connect-url')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Generate authenticated CSRF-signed LinkedIn OAuth authorization URL' })
  getConnectUrl(@CurrentUser() user: AuthenticatedUser) {
    return this.linkedInService.getAuthorizationUrl(user.id);
  }

  @Get('callback')
  @ApiOperation({ summary: 'Handle LinkedIn OAuth 2.0 callback and store encrypted tokens' })
  async callback(
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Query('error') error: string | undefined,
    @Query('error_description') errorDesc: string | undefined,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const frontendUrl = this.configService.get<string>('FRONTEND_URL') || 'http://localhost:3000';
    if (error || !code || !state) {
      const msg = errorDesc || error || 'LinkedIn authorization was cancelled.';
      return res.redirect(`${frontendUrl}/settings?linkedin_error=${encodeURIComponent(msg)}`);
    }

    try {
      await this.linkedInService.handleCallback(
        code,
        state,
        req.ip,
        req.headers['user-agent'],
      );
      return res.redirect(`${frontendUrl}/settings?linkedin=connected`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'LinkedIn connection failed.';
      return res.redirect(`${frontendUrl}/settings?linkedin_error=${encodeURIComponent(msg)}`);
    }
  }

  @Delete('disconnect')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Disconnect user LinkedIn integration and delete stored tokens' })
  disconnect(@CurrentUser() user: AuthenticatedUser) {
    return this.linkedInService.disconnect(user.id);
  }

  @Post('publish')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Publish a post directly to the authenticated user LinkedIn feed' })
  publish(@CurrentUser() user: AuthenticatedUser, @Body() dto: PublishLinkedInDto) {
    return this.linkedInService.publishPost(user.id, dto);
  }
}
