import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  applyUnicodeStyle,
  formatAsBulletList,
  formatAsHeading,
  formatAsNumberedList,
  getTextStats,
  normalizeParagraphSpacing,
  stripUnicodeFormatting,
} from '@postcraft/shared';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/auth.decorator';
import { PostsService } from '../posts/posts.service';
import { SaveFormattedPostDto, TransformTextDto } from './dto/formatter.dto';

@ApiTags('Text Formatter')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('formatter')
export class FormatterController {
  constructor(private readonly postsService: PostsService) {}

  @Post('transform')
  @ApiOperation({ summary: 'Transform text with LinkedIn Unicode formatting and return plain fallback + metrics' })
  transform(@Body() dto: TransformTextDto) {
    let formatted = dto.text;

    switch (dto.operation) {
      case 'bold':
      case 'italic':
      case 'boldItalic':
      case 'monospace':
        formatted = applyUnicodeStyle(dto.text, dto.operation);
        break;
      case 'heading':
        formatted = formatAsHeading(dto.text);
        break;
      case 'bullets':
        formatted = formatAsBulletList(dto.text, dto.bulletChar || '•');
        break;
      case 'numbered':
        formatted = formatAsNumberedList(dto.text);
        break;
      case 'spacing':
        formatted = normalizeParagraphSpacing(dto.text);
        break;
      case 'clear':
        formatted = stripUnicodeFormatting(dto.text);
        break;
    }

    return {
      formattedText: formatted,
      plainTextFallback: stripUnicodeFormatting(formatted),
      stats: getTextStats(formatted),
      accessibilityNotice:
        'Unicode styling uses mathematical alphanumeric symbols that may not be read accurately by all screen readers or older mobile devices.',
    };
  }

  @Post('save')
  @ApiOperation({ summary: 'Save formatted post text into the user Post library' })
  saveFormatted(@CurrentUser() user: AuthenticatedUser, @Body() dto: SaveFormattedPostDto) {
    const plainFallback = stripUnicodeFormatting(dto.formattedText);
    return this.postsService.create(user.id, {
      title: dto.title,
      content: plainFallback,
      formattedText: dto.formattedText,
      changeNote: 'Saved from Text Formatter',
    });
  }
}
