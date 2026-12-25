import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AIService } from '../ai/ai.service';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/auth.decorator';
import {
  GenerateHashtagsDto,
  GenerateHooksDto,
  GeneratePostDto,
  RewritePostDto,
} from './dto/ai-writer.dto';

@ApiTags('AI Post Writer')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('ai-writer')
export class AIWriterController {
  constructor(private readonly aiService: AIService) {}

  @Get('status')
  @ApiOperation({ summary: 'Check configured AI text and image provider availability' })
  getStatus() {
    return this.aiService.getStatus();
  }

  @Post('generate')
  @ApiOperation({ summary: 'Generate structured LinkedIn post variation(s)' })
  generate(@CurrentUser() user: AuthenticatedUser, @Body() dto: GeneratePostDto) {
    return this.aiService.generatePost(user.id, dto);
  }

  @Post('rewrite')
  @ApiOperation({ summary: 'Rewrite, improve grammar, shorten, expand, or regenerate post section' })
  rewrite(@CurrentUser() user: AuthenticatedUser, @Body() dto: RewritePostDto) {
    return this.aiService.rewritePost(user.id, dto);
  }

  @Post('hooks')
  @ApiOperation({ summary: 'Generate 5 non-clickbait LinkedIn hooks' })
  hooks(@CurrentUser() user: AuthenticatedUser, @Body() dto: GenerateHooksDto) {
    return this.aiService.generateHooks(user.id, dto);
  }

  @Post('hashtags')
  @ApiOperation({ summary: 'Generate relevant LinkedIn hashtags' })
  hashtags(@CurrentUser() user: AuthenticatedUser, @Body() dto: GenerateHashtagsDto) {
    return this.aiService.generateHashtags(user.id, dto);
  }
}
