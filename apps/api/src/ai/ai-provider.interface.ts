export interface TextGenerationRequest {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  timeoutMs?: number;
}

export interface TextGenerationResult<T> {
  data: T;
  model: string;
  tokensUsed?: number;
}

export interface TextGenerationProvider {
  readonly providerName: string;
  isConfigured(): boolean;
  generateJson<T>(request: TextGenerationRequest): Promise<TextGenerationResult<T>>;
}

export interface ImageGenerationRequest {
  prompt: string;
  size: '1024x1024' | '1024x1536' | '1536x1024';
  referenceImageBase64?: string;
  timeoutMs?: number;
}

export interface ImageGenerationResult {
  imageBase64: string;
  mimeType: string;
  model: string;
}

export interface ImageGenerationProvider {
  readonly providerName: string;
  isConfigured(): boolean;
  generateImage(request: ImageGenerationRequest): Promise<ImageGenerationResult>;
}
