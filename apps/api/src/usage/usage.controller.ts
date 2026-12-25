import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/auth.decorator';
import { CreditsService } from './credits.service';

@ApiTags('Usage & Credits')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('usage')
export class UsageController {
  constructor(private readonly creditsService: CreditsService) {}

  @Get()
  @ApiOperation({ summary: 'Get current credit balance and transactional usage ledger history' })
  async getUsage(@CurrentUser() user: AuthenticatedUser, @Query('limit') limit?: string) {
    const parsedLimit = limit ? Math.max(1, Math.min(100, Number(limit) || 50)) : 50;
    return this.creditsService.getUsageHistory(user.id, parsedLimit);
  }
}
