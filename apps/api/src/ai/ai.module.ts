import { Global, Module } from '@nestjs/common';
import { AIService } from './ai.service';
import { GeminiProvider } from './gemini.provider';
import { OpenAIProvider } from './openai.provider';

@Global()
@Module({
  providers: [GeminiProvider, OpenAIProvider, AIService],
  exports: [AIService, GeminiProvider, OpenAIProvider],
})
export class AIModule {}
