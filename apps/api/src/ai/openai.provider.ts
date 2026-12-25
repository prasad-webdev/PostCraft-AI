import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ImageGenerationProvider,
  ImageGenerationRequest,
  ImageGenerationResult,
  TextGenerationProvider,
  TextGenerationRequest,
  TextGenerationResult,
} from './ai-provider.interface';

@Injectable()
export class OpenAIProvider implements TextGenerationProvider, ImageGenerationProvider {
  readonly providerName = 'openai';
  private readonly logger = new Logger(OpenAIProvider.name);
  private readonly textModel = 'gpt-4o-mini';
  private readonly imageModel = 'gpt-image-1';

  constructor(private readonly configService: ConfigService) {}

  isConfigured(): boolean {
    return Boolean(this.configService.get<string>('OPENAI_API_KEY')?.trim());
  }

  async generateJson<T>(request: TextGenerationRequest): Promise<TextGenerationResult<T>> {
    const apiKey = this.configService.get<string>('OPENAI_API_KEY')?.trim();
    if (!apiKey) {
      throw new ServiceUnavailableException(
        'OpenAI API key is not configured. Set OPENAI_API_KEY in your server .env file.',
      );
    }

    const timeoutMs = request.timeoutMs ?? 35000;
    let lastError: Error | null = null;

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          signal: AbortSignal.timeout(timeoutMs),
          body: JSON.stringify({
            model: this.textModel,
            temperature: request.temperature ?? 0.7,
            response_format: { type: 'json_object' },
            messages: [
              { role: 'system', content: request.systemPrompt },
              { role: 'user', content: request.userPrompt },
            ],
          }),
        });

        if (!res.ok) {
          const errText = await res.text().catch(() => '');
          throw new Error(`OpenAI API error (${res.status}): ${errText.slice(0, 300)}`);
        }

        const json = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
          usage?: { total_tokens?: number };
        };

        const content = json.choices?.[0]?.message?.content;
        if (!content) throw new Error('OpenAI returned an empty response.');

        const parsed = JSON.parse(content) as T;
        return {
          data: parsed,
          model: this.textModel,
          tokensUsed: json.usage?.total_tokens,
        };
      } catch (error) {
        lastError = error instanceof Error ? error : new Error('Unknown OpenAI failure');
        this.logger.warn(`OpenAI text attempt ${attempt + 1} failed: ${lastError.message}`);
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 800));
        }
      }
    }

    throw lastError ?? new Error('OpenAI generation failed.');
  }

  async generateImage(request: ImageGenerationRequest): Promise<ImageGenerationResult> {
    const apiKey = this.configService.get<string>('OPENAI_API_KEY')?.trim();
    if (!apiKey) {
      throw new ServiceUnavailableException(
        'OpenAI API key is not configured. Set OPENAI_API_KEY in your server .env file.',
      );
    }

    const timeoutMs = request.timeoutMs ?? 60000;
    const res = await fetch('https://api.openai.com/v1/images/generations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify({
        model: this.imageModel,
        prompt: request.prompt,
        size: request.size,
        n: 1,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`OpenAI Image API error (${res.status}): ${errText.slice(0, 300)}`);
    }

    const json = (await res.json()) as {
      data?: Array<{ b64_json?: string; url?: string }>;
    };

    const item = json.data?.[0];
    if (item?.b64_json) {
      return {
        imageBase64: item.b64_json,
        mimeType: 'image/png',
        model: this.imageModel,
      };
    }

    if (item?.url) {
      const imgRes = await fetch(item.url, { signal: AbortSignal.timeout(20000) });
      const arrayBuf = await imgRes.arrayBuffer();
      return {
        imageBase64: Buffer.from(arrayBuf).toString('base64'),
        mimeType: imgRes.headers.get('content-type') || 'image/png',
        model: this.imageModel,
      };
    }

    throw new Error('OpenAI Image API returned no image payload.');
  }
}
