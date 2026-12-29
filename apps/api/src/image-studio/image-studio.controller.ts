import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AIGenerationType } from '@prisma/client';
import { IsIn, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/auth.decorator';
import { GenerateImageDto } from './dto/image-studio.dto';
import { ImageStudioService } from './image-studio.service';

class SavePosterDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  title!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  headline!: string;

  @IsIn(['1:1', '4:5', '1.91:1', '9:16'])
  aspectRatio!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  style!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(12000000)
  dataUrl!: string;
}

@ApiTags('Image Studio')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('image-studio')
export class ImageStudioController {
  constructor(private readonly imageStudioService: ImageStudioService) {}

  @Get('status')
  @ApiOperation({ summary: 'Check AI image provider, storage, and BullMQ queue status' })
  getStatus() {
    return this.imageStudioService.getStatus();
  }

  @Get()
  @ApiOperation({ summary: 'List generated and saved images for authenticated user' })
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.imageStudioService.listImages(user.id);
  }

  @Post('poster')
  @ApiOperation({ summary: 'Save a user-designed Branded Poster visual to library (0 credits)' })
  savePoster(@CurrentUser() user: AuthenticatedUser, @Body() dto: SavePosterDto) {
    return this.imageStudioService.savePosterImage(user.id, dto);
  }

  @Post('generate')
  @ApiOperation({ summary: 'Queue AI image generation job (5 credits, auto-refunded on failure)' })
  generate(@CurrentUser() user: AuthenticatedUser, @Body() dto: GenerateImageDto) {
    return this.imageStudioService.enqueueGeneration(user.id, dto, AIGenerationType.IMAGE);
  }

  @Post('variations')
  @ApiOperation({ summary: 'Queue AI image variation job' })
  variations(@CurrentUser() user: AuthenticatedUser, @Body() dto: GenerateImageDto) {
    return this.imageStudioService.enqueueGeneration(user.id, dto, AIGenerationType.IMAGE_VARIATION);
  }

  @Post('edit')
  @ApiOperation({ summary: 'Queue AI image edit job with optional reference image' })
  edit(@CurrentUser() user: AuthenticatedUser, @Body() dto: GenerateImageDto) {
    return this.imageStudioService.enqueueGeneration(user.id, dto, AIGenerationType.IMAGE_EDIT);
  }

  @Get('jobs/:jobId')
  @ApiOperation({ summary: 'Poll image generation job progress and resulting Image record' })
  getJob(@CurrentUser() user: AuthenticatedUser, @Param('jobId', ParseUUIDPipe) jobId: string) {
    return this.imageStudioService.getJobStatus(user.id, jobId);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete an image owned by the authenticated user' })
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.imageStudioService.deleteImage(user.id, id);
  }
}
