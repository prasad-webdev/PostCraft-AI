import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PostStatus } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/auth.decorator';
import { CreatePostDto, UpdatePostDto } from './dto/post.dto';
import { PostsService } from './posts.service';

@ApiTags('Posts')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('posts')
export class PostsController {
  constructor(private readonly postsService: PostsService) {}

  @Get()
  @ApiOperation({ summary: 'List authenticated user posts' })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('status') status?: PostStatus,
    @Query('search') search?: string,
    @Query('archived') archived?: string,
  ) {
    return this.postsService.list(user.id, {
      status,
      search,
      archived: archived === 'true',
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single post with version history' })
  getOne(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.postsService.getById(user.id, id);
  }

  @Post()
  @ApiOperation({ summary: 'Create and persist a new LinkedIn post draft' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreatePostDto) {
    return this.postsService.create(user.id, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a post and optionally record a new version' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePostDto,
  ) {
    return this.postsService.update(user.id, id, dto);
  }

  @Post(':id/restore/:versionId')
  @ApiOperation({ summary: 'Restore a previous PostVersion snapshot' })
  restoreVersion(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('versionId', ParseUUIDPipe) versionId: string,
  ) {
    return this.postsService.restoreVersion(user.id, id, versionId);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a post owned by the authenticated user' })
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.postsService.remove(user.id, id);
  }
}
