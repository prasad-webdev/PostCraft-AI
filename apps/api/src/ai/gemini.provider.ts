import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  TextGenerationProvider,
  TextGenerationRequest,
  TextGenerationResult,
} from './ai-provider.interface';

@Injectable()
export class GeminiProvider implements TextGenerationProvider {
  readonly providerName = 'gemini';
  private readonly logger = new Logger(GeminiProvider.name);

  constructor(private readonly configService: ConfigService) {}

  private getModel(): string {
    return this.configService.get<string>('GEMINI_TEXT_MODEL')?.trim() || 'gemini-3.5-flash-lite';
  }

  isConfigured(): boolean {
    return Boolean(this.configService.get<string>('GEMINI_API_KEY')?.trim());
  }

  async generateJson<T>(request: TextGenerationRequest): Promise<TextGenerationResult<T>> {
    const apiKey = this.configService.get<string>('GEMINI_API_KEY')?.trim();
    if (!apiKey) {
      throw new ServiceUnavailableException(
        'Gemini API key is not configured. Set GEMINI_API_KEY in your server .env file.',
      );
    }

    const model = this.getModel();
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const timeoutMs = request.timeoutMs ?? 35000;

    let lastError: Error | null = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      let shouldRetry = false;
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(timeoutMs),
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: request.systemPrompt }],
            },
            contents: [
              {
                role: 'user',
                parts: [{ text: request.userPrompt }],
              },
            ],
            generationConfig: {
              temperature: request.temperature ?? 0.7,
              responseMimeType: 'application/json',
            },
          }),
        });

        if (!res.ok) {
          const errorText = await res.text().catch(() => '');
          if (res.status >= 500 || res.status === 429) {
            shouldRetry = true;
            throw new Error(`Gemini transient error (${res.status}): ${errorText.slice(0, 200)}`);
          }
          throw new Error(`Gemini API error (${res.status}): ${errorText.slice(0, 300)}`);
        }

        const json = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          usageMetadata?: { totalTokenCount?: number };
        };

        const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!rawText) {
          throw new Error('Gemini returned an empty response.');
        }

        const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
        const parsed = JSON.parse(cleaned) as T;

        return {
          data: parsed,
          model,
          tokensUsed: json.usageMetadata?.totalTokenCount,
        };
      } catch (error) {
        lastError = error instanceof Error ? error : new Error('Unknown Gemini failure');
        this.logger.warn(`Gemini attempt ${attempt + 1} failed: ${lastError.message}`);
        if (attempt === 0 && shouldRetry) {
          await new Promise((r) => setTimeout(r, 800));
          continue;
        }
        break;
      }
    }

    throw lastError ?? new Error('Gemini generation failed.');
  }
}
