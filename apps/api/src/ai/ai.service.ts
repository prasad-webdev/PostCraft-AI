import {
  Injectable,
  InternalServerErrorException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AIGenerationStatus, AIGenerationType, CreditActionType } from '@prisma/client';
import {
  CREDIT_COSTS,
  GenerateHashtagsInput,
  GenerateHooksInput,
  GeneratePostInput,
  GeneratedPostStructure,
  RewritePostInput,
} from '@postcraft/shared';
import { PrismaService } from '../prisma/prisma.service';
import { CreditsService } from '../usage/credits.service';
import { TextGenerationProvider } from './ai-provider.interface';
import { GeminiProvider } from './gemini.provider';
import { OpenAIProvider } from './openai.provider';

const AUTHENTICITY_SYSTEM_RULE = [
  'You are an expert LinkedIn editorial strategist inside PostCraft AI.',
  'STRICT ACCURACY RULE: Never fabricate personal experiences, first-person anecdotes, statistics, percentages, revenue numbers, job titles, client names, credentials, or achievements.',
  'Only reference facts explicitly supplied by the user. When writing in first person, use general observations, frameworks, or placeholders like [your example] rather than inventing fake events.',
  'Always return valid JSON matching the exact schema requested.',
].join(' ');

@Injectable()
export class AIService {
  private readonly logger = new Logger(AIService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly creditsService: CreditsService,
    private readonly geminiProvider: GeminiProvider,
    private readonly openaiProvider: OpenAIProvider,
  ) {}

  private resolveTextProvider(): TextGenerationProvider {
    const configured = (this.configService.get<string>('AI_TEXT_PROVIDER') || 'gemini').toLowerCase();
    if (configured === 'openai') {
      if (this.openaiProvider.isConfigured()) return this.openaiProvider;
      if (this.geminiProvider.isConfigured()) return this.geminiProvider;
      return this.openaiProvider;
    }
    if (this.geminiProvider.isConfigured()) return this.geminiProvider;
    if (this.openaiProvider.isConfigured()) return this.openaiProvider;
    return this.geminiProvider;
  }

  getStatus() {
    const preferredText = (this.configService.get<string>('AI_TEXT_PROVIDER') || 'gemini').toLowerCase();
    const activeProvider = this.resolveTextProvider();
    return {
      textConfigured: this.geminiProvider.isConfigured() || this.openaiProvider.isConfigured(),
      preferredTextProvider: preferredText,
      activeTextProvider: activeProvider.providerName,
      imageConfigured: this.openaiProvider.isConfigured(),
      activeImageProvider: 'openai',
    };
  }

  private async getBrandContext(userId: string, useBrandProfile = true): Promise<string> {
    if (!useBrandProfile) return '';
    const brand = await this.prisma.brandProfile.findFirst({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { updatedAt: 'desc' }],
    });
    if (!brand) return '';

    return [
      `Brand Profile Context (keep user style consistent):`,
      `- Brand Name: ${brand.brandName}`,
      brand.description ? `- Description: ${brand.description}` : '',
      `- Preferred Tone: ${brand.writingTone}`,
      brand.targetAudience ? `- Target Audience: ${brand.targetAudience}` : '',
      brand.writingSamples.length > 0
        ? `- Writing Style Reference Sample: ${brand.writingSamples[0].slice(0, 600)}`
        : '',
    ]
      .filter(Boolean)
      .join('\n');
  }

  async runTrackedTextGeneration<T>(params: {
    userId: string;
    type: AIGenerationType;
    creditAction: CreditActionType;
    creditCost: number;
    promptSummary: string;
    inputParams: Record<string, unknown>;
    systemPrompt: string;
    userPrompt: string;
    temperature?: number;
  }): Promise<{ result: T; creditsRemaining: number; generationId: string }> {
    const provider = this.resolveTextProvider();
    if (!provider.isConfigured()) {
      throw new ServiceUnavailableException(
        'AI text generation is not configured yet. Add GEMINI_API_KEY or OPENAI_API_KEY to your server .env file.',
      );
    }

    const generation = await this.prisma.aIGeneration.create({
      data: {
        userId: params.userId,
        type: params.type,
        provider: provider.providerName,
        model: 'pending',
        prompt: params.promptSummary,
        inputParams: params.inputParams as object,
        status: AIGenerationStatus.PROCESSING,
        creditsCharged: params.creditCost,
      },
    });

    const { balanceAfter } = await this.creditsService.reserveCredits({
      userId: params.userId,
      amount: params.creditCost,
      action: params.creditAction,
      description: `${params.type} generation`,
      referenceType: 'AIGeneration',
      referenceId: generation.id,
      idempotencyKey: `ai-charge:${generation.id}`,
    });

    const startMs = Date.now();
    try {
      const response = await provider.generateJson<T>({
        systemPrompt: params.systemPrompt,
        userPrompt: params.userPrompt,
        temperature: params.temperature,
      });

      const durationMs = Date.now() - startMs;
      await this.prisma.aIGeneration.update({
        where: { id: generation.id },
        data: {
          model: response.model,
          outputData: response.data as object,
          status: AIGenerationStatus.COMPLETED,
          tokensUsed: response.tokensUsed,
          durationMs,
        },
      });

      return {
        result: response.data,
        creditsRemaining: balanceAfter,
        generationId: generation.id,
      };
    } catch (error) {
      const durationMs = Date.now() - startMs;
      const errMsg = error instanceof Error ? error.message : 'AI generation failed.';
      this.logger.error(`AI generation ${generation.id} failed: ${errMsg}`);

      const refund = await this.creditsService.refundCredits({
        userId: params.userId,
        amount: params.creditCost,
        description: `Automatic refund for failed ${params.type} generation`,
        referenceType: 'AIGeneration',
        referenceId: generation.id,
        idempotencyKey: `ai-refund:${generation.id}`,
      });

      await this.prisma.aIGeneration.update({
        where: { id: generation.id },
        data: {
          status: AIGenerationStatus.REFUNDED,
          durationMs,
          errorMessage: errMsg,
        },
      });

      if (error instanceof ServiceUnavailableException) throw error;
      throw new InternalServerErrorException(
        `AI generation failed and your ${params.creditCost} credit(s) were automatically refunded (Balance: ${refund.balanceAfter}). Details: ${errMsg}`,
      );
    }
  }

  async generatePost(userId: string, input: GeneratePostInput) {
    const brandCtx = await this.getBrandContext(userId, input.useBrandProfile);
    const lengthGuide =
      input.length === 'SHORT'
        ? '80-130 words, concise punchy spacing'
        : input.length === 'LONG'
          ? '240-360 words, clear scannable sections'
          : '140-220 words, balanced readability';

    const userPrompt = [
      `Generate ${input.variations} distinct LinkedIn post variation(s) as JSON:`,
      `{ "variations": [ { "hook": string, "mainContent": string, "keyTakeaway": string, "cta": string, "hashtags": string[], "fullPost": string } ] }`,
      `Topic: ${input.topic}`,
      input.audience ? `Target Audience: ${input.audience}` : '',
      `Tone: ${input.tone}`,
      `Length: ${lengthGuide}`,
      `Language: ${input.language}`,
      input.instructions ? `Additional Instructions: ${input.instructions}` : '',
      input.writingSample ? `Match style of sample: ${input.writingSample}` : '',
      brandCtx,
    ]
      .filter(Boolean)
      .join('\n');

    return this.runTrackedTextGeneration<{ variations: GeneratedPostStructure[] }>({
      userId,
      type: AIGenerationType.POST,
      creditAction: CreditActionType.POST_GENERATION,
      creditCost: CREDIT_COSTS.POST_GENERATION,
      promptSummary: `Post: ${input.topic}`,
      inputParams: input as unknown as Record<string, unknown>,
      systemPrompt: AUTHENTICITY_SYSTEM_RULE,
      userPrompt,
    });
  }

  async rewritePost(userId: string, input: RewritePostInput) {
    const brandCtx = await this.getBrandContext(userId, true);
    const userPrompt = [
      `Transform the LinkedIn post according to mode="${input.mode}". Return JSON:`,
      `{ "hook": string, "mainContent": string, "keyTakeaway": string, "cta": string, "hashtags": string[], "fullPost": string }`,
      input.hook ? `Current Hook: ${input.hook}` : '',
      `Current Content:\n${input.content}`,
      input.cta ? `Current CTA: ${input.cta}` : '',
      input.tone ? `Target Tone: ${input.tone}` : '',
      input.instructions ? `Instructions: ${input.instructions}` : '',
      brandCtx,
    ]
      .filter(Boolean)
      .join('\n');

    return this.runTrackedTextGeneration<GeneratedPostStructure>({
      userId,
      type: AIGenerationType.REWRITE,
      creditAction: CreditActionType.POST_REWRITE,
      creditCost: CREDIT_COSTS.POST_REWRITE,
      promptSummary: `Rewrite (${input.mode})`,
      inputParams: input as unknown as Record<string, unknown>,
      systemPrompt: AUTHENTICITY_SYSTEM_RULE,
      userPrompt,
      temperature: 0.55,
    });
  }

  async generateHooks(userId: string, input: GenerateHooksInput) {
    const userPrompt = [
      `Generate 5 distinct, non-clickbait LinkedIn opening hooks for:`,
      `Topic: ${input.topic}`,
      input.audience ? `Audience: ${input.audience}` : '',
      `Tone: ${input.tone}`,
      `Return JSON: { "hooks": string[] }`,
    ]
      .filter(Boolean)
      .join('\n');

    return this.runTrackedTextGeneration<{ hooks: string[] }>({
      userId,
      type: AIGenerationType.HOOKS,
      creditAction: CreditActionType.POST_GENERATION,
      creditCost: CREDIT_COSTS.POST_GENERATION,
      promptSummary: `Hooks: ${input.topic}`,
      inputParams: input as unknown as Record<string, unknown>,
      systemPrompt: AUTHENTICITY_SYSTEM_RULE,
      userPrompt,
    });
  }

  async generateHashtags(userId: string, input: GenerateHashtagsInput) {
    const userPrompt = [
      `Generate ${input.count} relevant LinkedIn hashtags (starting with #) for:`,
      `Topic: ${input.topic}`,
      input.content ? `Post Draft: ${input.content.slice(0, 1200)}` : '',
      `Return JSON: { "hashtags": string[] }`,
    ]
      .filter(Boolean)
      .join('\n');

    return this.runTrackedTextGeneration<{ hashtags: string[] }>({
      userId,
      type: AIGenerationType.HASHTAGS,
      creditAction: CreditActionType.POST_GENERATION,
      creditCost: CREDIT_COSTS.POST_GENERATION,
      promptSummary: `Hashtags: ${input.topic}`,
      inputParams: input as unknown as Record<string, unknown>,
      systemPrompt: AUTHENTICITY_SYSTEM_RULE,
      userPrompt,
      temperature: 0.4,
    });
  }

  getImageProvider(): OpenAIProvider {
    return this.openaiProvider;
  }

  async generateCarousel(
    userId: string,
    input: { topic: string; slideCount: number; tone?: string; audience?: string },
  ) {
    const brandCtx = await this.getBrandContext(userId, true);
    const userPrompt = [
      `Design a ${input.slideCount}-slide educational LinkedIn carousel as JSON:`,
      `{ "title": string, "slides": [ { "layoutType": "COVER" | "CONTENT" | "CTA", "headline": string, "body": string, "badge": string } ] }`,
      `Topic: ${input.topic}`,
      `Slide 1 must be layoutType="COVER", middle slides "CONTENT", final slide "CTA".`,
      `Keep headlines under 10 words and body under 35 words per slide for clean visual layout.`,
      input.tone ? `Tone: ${input.tone}` : '',
      input.audience ? `Audience: ${input.audience}` : '',
      brandCtx,
    ]
      .filter(Boolean)
      .join('\n');

    return this.runTrackedTextGeneration<{
      title: string;
      slides: Array<{ layoutType: string; headline: string; body: string; badge?: string }>;
    }>({
      userId,
      type: AIGenerationType.CAROUSEL,
      creditAction: CreditActionType.CAROUSEL_GENERATION,
      creditCost: CREDIT_COSTS.CAROUSEL_FIVE_SLIDES,
      promptSummary: `Carousel (${input.slideCount} slides): ${input.topic}`,
      inputParams: input,
      systemPrompt: AUTHENTICITY_SYSTEM_RULE,
      userPrompt,
    });
  }

  async analyzePost(userId: string, input: { content: string; audience?: string }) {
    const userPrompt = [
      `Analyze the LinkedIn post below transparently. DO NOT predict engagement, impressions, likes, or virality.`,
      `Score each rubric item from 0 to 100 and provide an overall qualityScore (0-100), strengths[], weaknesses[], suggestions[], and an improvedVersion.`,
      `Return JSON: { "qualityScore": number, "breakdown": { "hookQuality": number, "readability": number, "grammar": number, "paragraphStructure": number, "clarity": number, "cta": number, "hashtags": number, "audienceRelevance": number }, "strengths": string[], "weaknesses": string[], "suggestions": string[], "improvedVersion": string }`,
      input.audience ? `Target Audience: ${input.audience}` : '',
      `Post Content:\n${input.content}`,
    ]
      .filter(Boolean)
      .join('\n');

    return this.runTrackedTextGeneration<{
      qualityScore: number;
      breakdown: Record<string, number>;
      strengths: string[];
      weaknesses: string[];
      suggestions: string[];
      improvedVersion: string;
    }>({
      userId,
      type: AIGenerationType.ANALYSIS,
      creditAction: CreditActionType.POST_ANALYSIS,
      creditCost: CREDIT_COSTS.POST_ANALYSIS,
      promptSummary: 'Post Quality Analysis',
      inputParams: input,
      systemPrompt: AUTHENTICITY_SYSTEM_RULE,
      userPrompt,
      temperature: 0.35,
    });
  }

  async analyzeLinkedInProfile(
    userId: string,
    input: {
      fullName: string;
      headline?: string;
      bio?: string;
      roleTitle?: string;
      industry?: string;
      location?: string;
      targetAudience?: string;
      focusTopics?: string;
      linkedinConnected: boolean;
      connectedSocials: string[];
      publishedPostsCount: number;
      totalPostsCount: number;
      scheduledCount: number;
    },
  ) {
    const brandCtx = await this.getBrandContext(userId, true);
    const userPrompt = [
      `Evaluate this creator's LinkedIn & social profile positioning transparently.`,
      `STRICT ACCURACY RULE: Never invent fake experience, companies, education, follower counts, engagement numbers, or virality predictions.`,
      `Score each rubric area 0-100 and return exact JSON:`,
      `{ "qualityScore": number, "breakdown": { "identitySetup": number, "headlineClarity": number, "bioStructure": number, "audienceFit": number, "crossChannelPresence": number, "contentConsistency": number }, "strengths": string[], "weaknesses": string[], "suggestions": string[], "suggestedHeadlines": string[], "improvedBio": string, "contentPillars": string[] }`,
      `Creator Name: ${input.fullName}`,
      `LinkedIn OAuth Connected: ${input.linkedinConnected ? 'Yes' : 'No'}`,
      `Other Connected Channels: ${input.connectedSocials.length ? input.connectedSocials.join(', ') : 'None yet'}`,
      `Role / Industry / Location: ${[input.roleTitle, input.industry, input.location].filter(Boolean).join(' · ') || 'Not specified'}`,
      `Current Headline: ${input.headline || '(missing)'}`,
      `Current About / Bio: ${input.bio || '(missing)'}`,
      input.targetAudience ? `Target Audience: ${input.targetAudience}` : '',
      input.focusTopics ? `Core Focus Topics: ${input.focusTopics}` : '',
      `Workspace Activity: ${input.totalPostsCount} saved posts (${input.publishedPostsCount} published), ${input.scheduledCount} planned entries`,
      `Provide 3 concise suggestedHeadlines tailored strictly to supplied info, 1 clean improvedBio (no fabricated achievements), and 3 contentPillars.`,
      brandCtx,
    ]
      .filter(Boolean)
      .join('\n');

    return this.runTrackedTextGeneration<{
      qualityScore: number;
      breakdown: Record<string, number>;
      strengths: string[];
      weaknesses: string[];
      suggestions: string[];
      suggestedHeadlines: string[];
      improvedBio: string;
      contentPillars: string[];
    }>({
      userId,
      type: AIGenerationType.ANALYSIS,
      creditAction: CreditActionType.POST_ANALYSIS,
      creditCost: CREDIT_COSTS.POST_ANALYSIS,
      promptSummary: 'LinkedIn & Social Profile Audit',
      inputParams: input,
      systemPrompt: AUTHENTICITY_SYSTEM_RULE,
      userPrompt,
      temperature: 0.35,
    });
  }

  async analyzeConnectedSocialAccounts(
    userId: string,
    input: {
      fullName: string;
      headline: string;
      bio: string;
      linkedinConnected: boolean;
      githubUsername: string | null;
      githubBio: string | null;
      githubReposCount: number;
      githubFollowers: number;
      githubTopLanguages: string[];
      githubRepoNames: string[];
      websiteUrl: string | null;
      websiteTitle: string | null;
      hasOpenGraphImage: boolean;
      instagramHandle: string | null;
      whatsappReady: boolean;
    },
  ) {
    const brandCtx = await this.getBrandContext(userId, true);
    const userPrompt = [
      `Conduct a cross-platform social media audit covering this creator's MAIN LinkedIn account and ALL linked social accounts (GitHub, Portfolio Website, Instagram, WhatsApp).`,
      `STRICT ACCURACY RULE: Reference ONLY real details supplied below. Never fabricate companies, degrees, metrics, or engagement predictions.`,
      `Return exact JSON:`,
      `{ "overallSummary": string, "platformAdvice": { "linkedin": string, "github": string, "website": string, "instagram": string, "whatsapp": string }, "suggestedHeadlines": string[], "improvedBio": string, "contentPillars": string[] }`,
      `Name: ${input.fullName}`,
      `LinkedIn OAuth Connected: ${input.linkedinConnected ? 'Yes' : 'No'}`,
      `LinkedIn Headline: ${input.headline || '(none)'}`,
      `LinkedIn Bio: ${input.bio || '(none)'}`,
      `GitHub: ${input.githubUsername ? `@${input.githubUsername} (${input.githubReposCount} public repos, ${input.githubFollowers} followers, languages: ${input.githubTopLanguages.join(', ') || 'mixed'}, recent repos: ${input.githubRepoNames.join(', ') || 'none'}, bio: ${input.githubBio || 'none'})` : 'Not linked'}`,
      `Portfolio Website: ${input.websiteUrl ? `${input.websiteUrl} (title: ${input.websiteTitle || 'none'}, og:image present: ${input.hasOpenGraphImage})` : 'Not linked'}`,
      `Instagram: ${input.instagramHandle ? `@${input.instagramHandle}` : 'Not linked'}`,
      `WhatsApp International Ready: ${input.whatsappReady ? 'Yes' : 'Needs country code'}`,
      brandCtx,
    ]
      .filter(Boolean)
      .join('\n');

    return this.runTrackedTextGeneration<{
      overallSummary: string;
      platformAdvice: {
        linkedin: string;
        github: string;
        website: string;
        instagram: string;
        whatsapp: string;
      };
      suggestedHeadlines: string[];
      improvedBio: string;
      contentPillars: string[];
    }>({
      userId,
      type: AIGenerationType.ANALYSIS,
      creditAction: CreditActionType.POST_ANALYSIS,
      creditCost: CREDIT_COSTS.POST_ANALYSIS,
      promptSummary: 'Multi-Platform Social Accounts AI Audit',
      inputParams: input,
      systemPrompt: AUTHENTICITY_SYSTEM_RULE,
      userPrompt,
      temperature: 0.35,
    });
  }
}
