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
import { ContentResourceType } from '@prisma/client';
import { IsBoolean, IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/auth.decorator';
import { LibraryService } from './library.service';

class FolderDto {
  @IsString()
  @MaxLength(60)
  name!: string;

  @IsOptional()
  @IsString()
  color?: string;
}

class TagDto {
  @IsString()
  @MaxLength(40)
  name!: string;

  @IsOptional()
  @IsString()
  color?: string;
}

class AssignTagDto {
  @IsUUID()
  tagId!: string;

  @IsEnum(ContentResourceType)
  resourceType!: ContentResourceType;

  @IsUUID()
  resourceId!: string;
}

class ResourceFlagsDto {
  @IsOptional()
  @IsBoolean()
  isFavorite?: boolean;

  @IsOptional()
  @IsBoolean()
  isArchived?: boolean;

  @IsOptional()
  @IsUUID()
  folderId?: string | null;
}

@ApiTags('Content Library')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('library')
export class LibraryController {
  constructor(private readonly libraryService: LibraryService) {}

  @Get()
  @ApiOperation({ summary: 'Search, filter, and list all user library items, folders, and tags' })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('search') search?: string,
    @Query('type') type?: ContentResourceType,
    @Query('folderId') folderId?: string,
    @Query('tagId') tagId?: string,
    @Query('favoriteOnly') favoriteOnly?: string,
    @Query('archived') archived?: string,
    @Query('sort') sort?: 'newest' | 'oldest' | 'title',
  ) {
    return this.libraryService.getOverview(user.id, {
      search,
      type,
      folderId,
      tagId,
      favoriteOnly: favoriteOnly === 'true',
      archived: archived === 'true',
      sort,
    });
  }

  @Post('folders')
  createFolder(@CurrentUser() user: AuthenticatedUser, @Body() dto: FolderDto) {
    return this.libraryService.createFolder(user.id, dto.name, dto.color);
  }

  @Delete('folders/:id')
  deleteFolder(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.libraryService.deleteFolder(user.id, id);
  }

  @Post('tags')
  createTag(@CurrentUser() user: AuthenticatedUser, @Body() dto: TagDto) {
    return this.libraryService.createTag(user.id, dto.name, dto.color);
  }

  @Post('tags/assign')
  assignTag(@CurrentUser() user: AuthenticatedUser, @Body() dto: AssignTagDto) {
    return this.libraryService.assignTag(user.id, dto.tagId, dto.resourceType, dto.resourceId);
  }

  @Patch(':type/:id')
  updateFlags(
    @CurrentUser() user: AuthenticatedUser,
    @Param('type') type: ContentResourceType,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResourceFlagsDto,
  ) {
    return this.libraryService.updateResourceFlags(user.id, type, id, dto);
  }

  @Post(':type/:id/duplicate')
  duplicate(
    @CurrentUser() user: AuthenticatedUser,
    @Param('type') type: ContentResourceType,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.libraryService.duplicateResource(user.id, type, id);
  }
}
