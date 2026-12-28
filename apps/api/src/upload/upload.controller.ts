import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { Response } from 'express';
import * as fs from 'fs';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/auth.decorator';
import { StorageService } from './storage.service';

export class Base64UploadDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(12000000)
  dataUrl!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  filename!: string;
}

@ApiTags('Upload')
@Controller('upload')
export class UploadController {
  constructor(private readonly storageService: StorageService) {}

  @Post('image-base64')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Upload a validated PNG/JPEG/WebP reference image or logo' })
  async uploadBase64(@CurrentUser() user: AuthenticatedUser, @Body() dto: Base64UploadDto) {
    const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=\s]+)$/i.exec(dto.dataUrl);
    if (!match) {
      throw new BadRequestException('Invalid image data URL. Supported formats: PNG, JPEG, WebP.');
    }

    const mimeType = match[1].toLowerCase();
    const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
    return this.storageService.uploadImageBuffer({
      buffer,
      mimeType,
      folder: `user-${user.id}`,
      filenamePrefix: dto.filename.replace(/\.[^.]+$/, ''),
    });
  }

  @Get('files/:key')
  @ApiOperation({ summary: 'Serve local development uploaded image asset' })
  serveLocalFile(@Param('key') key: string, @Res() res: Response) {
    const filePath = this.storageService.getLocalFilePath(key);
    if (!fs.existsSync(filePath)) {
      throw new NotFoundException('Asset not found.');
    }
    return res.sendFile(filePath);
  }
}
