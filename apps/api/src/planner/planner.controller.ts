import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CalendarStatus } from '@prisma/client';
import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/auth.decorator';
import { PrismaService } from '../prisma/prisma.service';

class CreateCalendarEntryDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  category?: string;

  @IsDateString()
  scheduledFor!: string;

  @IsOptional()
  @IsEnum(CalendarStatus)
  status?: CalendarStatus;

  @IsOptional()
  @IsDateString()
  reminderAt?: string;

  @IsOptional()
  @IsUUID()
  postId?: string;
}

class UpdateCalendarEntryDto {
  @IsOptional()
  @IsString()
  @MaxLength(160)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  category?: string;

  @IsOptional()
  @IsDateString()
  scheduledFor?: string;

  @IsOptional()
  @IsEnum(CalendarStatus)
  status?: CalendarStatus;

  @IsOptional()
  @IsDateString()
  reminderAt?: string | null;
}

@ApiTags('Content Planner')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('planner')
export class PlannerController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'List scheduled and draft calendar entries for authenticated user' })
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.prisma.calendarEntry.findMany({
      where: { userId: user.id },
      orderBy: { scheduledFor: 'asc' },
      include: {
        post: {
          select: {
            id: true,
            title: true,
            hook: true,
            content: true,
            keyTakeaway: true,
            cta: true,
            hashtags: true,
          },
        },
      },
    });
  }

  @Post()
  @ApiOperation({ summary: 'Create a content planner entry' })
  async create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateCalendarEntryDto) {
    if (dto.postId) {
      const post = await this.prisma.post.findFirst({ where: { id: dto.postId, userId: user.id } });
      if (!post) throw new NotFoundException('Linked post not found.');
    }

    return this.prisma.calendarEntry.create({
      data: {
        userId: user.id,
        title: dto.title.trim(),
        notes: dto.notes?.trim(),
        category: dto.category?.trim() || 'General',
        scheduledFor: new Date(dto.scheduledFor),
        status: dto.status ?? CalendarStatus.DRAFT,
        reminderAt: dto.reminderAt ? new Date(dto.reminderAt) : null,
        postId: dto.postId ?? null,
      },
    });
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update or reschedule a calendar entry' })
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCalendarEntryDto,
  ) {
    const existing = await this.prisma.calendarEntry.findFirst({ where: { id, userId: user.id } });
    if (!existing) throw new NotFoundException('Calendar entry not found.');

    return this.prisma.calendarEntry.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes?.trim() } : {}),
        ...(dto.category !== undefined ? { category: dto.category.trim() } : {}),
        ...(dto.scheduledFor !== undefined ? { scheduledFor: new Date(dto.scheduledFor) } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.reminderAt !== undefined
          ? { reminderAt: dto.reminderAt ? new Date(dto.reminderAt) : null }
          : {}),
      },
    });
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a calendar entry' })
  async remove(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    const existing = await this.prisma.calendarEntry.findFirst({ where: { id, userId: user.id } });
    if (!existing) throw new NotFoundException('Calendar entry not found.');
    await this.prisma.calendarEntry.delete({ where: { id } });
    return { deleted: true, id };
  }
}
