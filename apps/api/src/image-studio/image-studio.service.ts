import {
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AIGenerationStatus, AIGenerationType, CreditActionType } from '@prisma/client';
import { CREDIT_COSTS, IMAGE_DIMENSIONS } from '@postcraft/shared';
import { Queue, Worker } from 'bullmq';
import { AIService } from '../ai/ai.service';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../upload/storage.service';
import { CreditsService } from '../usage/credits.service';
import { GenerateImageDto } from './dto/image-studio.dto';

interface ImageJobPayload {
  generationId: string;
  userId: string;
  prompt: string;
  style: string;
  aspectRatio: string;
  width: number;
  height: number;
  providerSize: '1024x1024' | '1024x1536' | '1536x1024';
  title: string;
}

@Injectable()
export class ImageStudioService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ImageStudioService.name);
  private queue: Queue<ImageJobPayload> | null = null;
  private worker: Worker<ImageJobPayload> | null = null;
  private queueReady = false;

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly aiService: AIService,
    private readonly creditsService: CreditsService,
    private readonly storageService: StorageService,
  ) {}

  async onModuleInit() {
    const host = this.configService.get<string>('REDIS_HOST') || 'localhost';
    const port = Number(this.configService.get<string>('REDIS_PORT') || 6380);
    const password = this.configService.get<string>('REDIS_PASSWORD') || undefined;

    const connection = {
      host,
      port,
      password,
      maxRetriesPerRequest: null as null,
      lazyConnect: true,
      enableOfflineQueue: false,
    };

    try {
      this.queue = new Queue<ImageJobPayload>('postcraft-image-generation', { connection });
      this.worker = new Worker<ImageJobPayload>(
        'postcraft-image-generation',
        async (job) => this.processGenerationJob(job.data),
        { connection, concurrency: 2 },
      );

      this.worker.on('error', (err) => {
        this.logger.warn(`BullMQ worker notice: ${err.message}`);
      });

      await this.queue.waitUntilReady();
      this.queueReady = true;
      this.logger.log(`BullMQ image queue connected to Redis (${host}:${port})`);
    } catch (err) {
      this.queueReady = false;
      this.logger.warn(
        `BullMQ Redis unavailable (${err instanceof Error ? err.message : 'unknown'}). Image jobs will execute asynchronously in-process.`,
      );
    }
  }

  async onModuleDestroy() {
    await this.worker?.close().catch(() => undefined);
    await this.queue?.close().catch(() => undefined);
  }

  getStatus() {
    const aiStatus = this.aiService.getStatus();
    return {
      configured: aiStatus.imageConfigured,
      provider: aiStatus.activeImageProvider,
      storageProvider: this.storageService.getActiveProviderName(),
      queueConnected: this.queueReady,
    };
  }

  listImages(userId: string) {
    return this.prisma.image.findMany({
      where: { userId, isArchived: false },
      orderBy: { createdAt: 'desc' },
    });
  }

  async deleteImage(userId: string, id: string) {
    const img = await this.prisma.image.findFirst({ where: { id, userId } });
    if (!img) throw new NotFoundException('Image not found.');
    await this.prisma.image.delete({ where: { id } });
    return { deleted: true, id };
  }

  async getJobStatus(userId: string, jobId: string) {
    const gen = await this.prisma.aIGeneration.findFirst({
      where: { id: jobId, userId },
    });
    if (!gen) throw new NotFoundException('Image generation job not found.');

    const output = (gen.outputData ?? {}) as { imageId?: string; storageUrl?: string };
    const image = output.imageId
      ? await this.prisma.image.findFirst({ where: { id: output.imageId, userId } })
      : null;

    return {
      jobId: gen.id,
      status: gen.status,
      errorMessage: gen.errorMessage,
      image,
      createdAt: gen.createdAt.toISOString(),
      updatedAt: gen.updatedAt.toISOString(),
    };
  }

  async savePosterImage(
    userId: string,
    dto: {
      title: string;
      headline: string;
      aspectRatio: string;
      style: string;
      dataUrl: string;
    },
  ) {
    const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dto.dataUrl);
    if (!match) {
      throw new ServiceUnavailableException('Invalid rendered poster image data.');
    }

    const dim = IMAGE_DIMENSIONS.find((d) => d.ratio === dto.aspectRatio) ?? IMAGE_DIMENSIONS[0];
    const stored = await this.storageService.uploadImageBuffer({
      buffer: Buffer.from(match[2], 'base64'),
      mimeType: match[1],
      folder: `images/${userId}`,
      filenamePrefix: 'postcraft-poster',
    });

    return this.prisma.image.create({
      data: {
        userId,
        title: dto.title.trim() || dto.headline.slice(0, 70),
        prompt: `Branded Poster: ${dto.headline}`,
        style: dto.style,
        aspectRatio: dim.ratio,
        width: dim.width,
        height: dim.height,
        storageUrl: stored.url,
        storageKey: stored.key,
        provider: `postcraft-poster/${stored.provider}`,
      },
    });
  }

  async enqueueGeneration(
    userId: string,
    dto: GenerateImageDto,
    type: AIGenerationType = AIGenerationType.IMAGE,
  ) {
    const imageProvider = this.aiService.getImageProvider();
    if (!imageProvider.isConfigured()) {
      throw new ServiceUnavailableException(
        'AI image generation is not configured yet. Add OPENAI_API_KEY in your server .env file.',
      );
    }

    const dim =
      IMAGE_DIMENSIONS.find((d) => d.ratio === dto.aspectRatio) ?? IMAGE_DIMENSIONS[0];
    const providerSize: ImageJobPayload['providerSize'] =
      dim.ratio === '1.91:1'
        ? '1536x1024'
        : dim.ratio === '4:5' || dim.ratio === '9:16'
          ? '1024x1536'
          : '1024x1024';

    const brand = await this.prisma.brandProfile.findFirst({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { updatedAt: 'desc' }],
    });

    const styledPrompt = [
      `${dto.prompt}.`,
      `Visual style: ${dto.style}.`,
      `Clean composition suitable for a professional LinkedIn post.`,
      brand ? `Incorporate brand palette accents (${brand.primaryColor}, ${brand.accentColor}).` : '',
    ]
      .filter(Boolean)
      .join(' ');

    const generation = await this.prisma.aIGeneration.create({
      data: {
        userId,
        type,
        provider: imageProvider.providerName,
        model: 'gpt-image-1',
        prompt: styledPrompt,
        inputParams: {
          style: dto.style,
          aspectRatio: dim.ratio,
          width: dim.width,
          height: dim.height,
        },
        status: AIGenerationStatus.PENDING,
        creditsCharged: CREDIT_COSTS.IMAGE_GENERATION,
      },
    });

    const { balanceAfter } = await this.creditsService.reserveCredits({
      userId,
      amount: CREDIT_COSTS.IMAGE_GENERATION,
      action: CreditActionType.IMAGE_GENERATION,
      description: `AI Image (${dto.style}, ${dim.ratio})`,
      referenceType: 'AIGeneration',
      referenceId: generation.id,
      idempotencyKey: `img-charge:${generation.id}`,
    });

    const payload: ImageJobPayload = {
      generationId: generation.id,
      userId,
      prompt: styledPrompt,
      style: dto.style,
      aspectRatio: dim.ratio,
      width: dim.width,
      height: dim.height,
      providerSize,
      title: dto.title?.trim() || dto.prompt.slice(0, 70),
    };

    if (this.queue && this.queueReady) {
      await this.queue.add('generate', payload, {
        jobId: generation.id,
        removeOnComplete: 50,
        removeOnFail: 50,
      });
    } else {
      setImmediate(() => {
        void this.processGenerationJob(payload);
      });
    }

    return {
      jobId: generation.id,
      status: AIGenerationStatus.PENDING,
      creditsRemaining: balanceAfter,
    };
  }

  private async processGenerationJob(payload: ImageJobPayload) {
    const startMs = Date.now();
    await this.prisma.aIGeneration.update({
      where: { id: payload.generationId },
      data: { status: AIGenerationStatus.PROCESSING },
    });

    try {
      const result = await this.aiService.getImageProvider().generateImage({
        prompt: payload.prompt,
        size: payload.providerSize,
      });

      const stored = await this.storageService.uploadImageBuffer({
        buffer: Buffer.from(result.imageBase64, 'base64'),
        mimeType: result.mimeType,
        folder: `images/${payload.userId}`,
        filenamePrefix: 'postcraft-img',
      });

      const imageRecord = await this.prisma.image.create({
        data: {
          userId: payload.userId,
          title: payload.title,
          prompt: payload.prompt,
          style: payload.style,
          aspectRatio: payload.aspectRatio,
          width: payload.width,
          height: payload.height,
          storageUrl: stored.url,
          storageKey: stored.key,
          provider: `${this.aiService.getImageProvider().providerName}/${stored.provider}`,
        },
      });

      await this.prisma.aIGeneration.update({
        where: { id: payload.generationId },
        data: {
          model: result.model,
          status: AIGenerationStatus.COMPLETED,
          durationMs: Date.now() - startMs,
          outputData: {
            imageId: imageRecord.id,
            storageUrl: stored.url,
          },
        },
      });
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : 'Image generation failed.';
      this.logger.error(`Image job ${payload.generationId} failed: ${errMsg}`);

      await this.creditsService.refundCredits({
        userId: payload.userId,
        amount: CREDIT_COSTS.IMAGE_GENERATION,
        description: 'Automatic refund for failed image generation',
        referenceType: 'AIGeneration',
        referenceId: payload.generationId,
        idempotencyKey: `img-refund:${payload.generationId}`,
      });

      await this.prisma.aIGeneration.update({
        where: { id: payload.generationId },
        data: {
          status: AIGenerationStatus.REFUNDED,
          durationMs: Date.now() - startMs,
          errorMessage: errMsg,
        },
      });
    }
  }
}
