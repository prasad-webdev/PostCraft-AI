import { Module } from '@nestjs/common';
import { AIWriterController } from './ai-writer.controller';

@Module({
  controllers: [AIWriterController],
})
export class AIWriterModule {}
