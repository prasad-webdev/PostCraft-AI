import { Module } from '@nestjs/common';
import { ImageStudioController } from './image-studio.controller';
import { ImageStudioService } from './image-studio.service';

@Module({
  controllers: [ImageStudioController],
  providers: [ImageStudioService],
  exports: [ImageStudioService],
})
export class ImageStudioModule {}
