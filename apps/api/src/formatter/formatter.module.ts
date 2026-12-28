import { Module } from '@nestjs/common';
import { PostsModule } from '../posts/posts.module';
import { FormatterController } from './formatter.controller';

@Module({
  imports: [PostsModule],
  controllers: [FormatterController],
})
export class FormatterModule {}
