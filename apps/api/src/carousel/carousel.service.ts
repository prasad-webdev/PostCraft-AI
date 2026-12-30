import { Injectable, NotFoundException } from '@nestjs/common';
import { CarouselElement, CarouselSlideDto, CarouselThemeConfig } from '@postcraft/shared';
import { AIService } from '../ai/ai.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCarouselDto, GenerateCarouselDto, UpdateCarouselDto } from './dto/carousel.dto';

function buildStructuredSlideElements(params: {
  layoutType: string;
  headline: string;
  body: string;
  badge?: string;
  slideIndex: number;
  totalSlides: number;
  theme: CarouselThemeConfig;
}): CarouselElement[] {
  const isCover = params.layoutType === 'COVER' || params.slideIndex === 0;
  const textColor = isCover ? '#FFFFFF' : params.theme.textColor;
  const accentColor = isCover ? '#FFB84D' : params.theme.primaryColor;

  return [
    {
      id: `el-pill-${params.slideIndex}`,
      type: 'shape',
      shapeKind: 'pill',
      x: 80,
      y: 90,
      width: 300,
      height: 54,
      fillColor: isCover ? '#FFFFFF' : params.theme.primaryColor,
      opacity: isCover ? 0.18 : 0.12,
    },
    {
      id: `el-badge-${params.slideIndex}`,
      type: 'text',
      x: 100,
      y: 100,
      width: 280,
      height: 40,
      text: params.badge || `SLIDE ${params.slideIndex + 1} / ${params.totalSlides}`,
      fontSize: 22,
      fontFamily: params.theme.fontFamily,
      fontWeight: 'bold',
      color: isCover ? '#FFFFFF' : accentColor,
      align: 'left',
    },
    {
      id: `el-head-${params.slideIndex}`,
      type: 'text',
      x: 80,
      y: isCover ? 340 : 250,
      width: 920,
      height: 280,
      text: params.headline,
      fontSize: isCover ? 64 : 52,
      fontFamily: params.theme.fontFamily,
      fontWeight: 'bold',
      color: textColor,
      align: 'left',
    },
    {
      id: `el-body-${params.slideIndex}`,
      type: 'text',
      x: 80,
      y: isCover ? 660 : 560,
      width: 920,
      height: 420,
      text: params.body,
      fontSize: 34,
      fontFamily: params.theme.fontFamily,
      fontWeight: 'normal',
      color: isCover ? '#EFEAFF' : '#4A4668',
      align: 'left',
    },
    {
      id: `el-footer-${params.slideIndex}`,
      type: 'text',
      x: 80,
      y: 1220,
      width: 600,
      height: 50,
      text: params.theme.authorHandle || '@postcraft_creator',
      fontSize: 24,
      fontFamily: params.theme.fontFamily,
      fontWeight: 'bold',
      color: isCover ? '#FFFFFF' : params.theme.primaryColor,
      align: 'left',
    },
  ];
}

@Injectable()
export class CarouselService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly aiService: AIService,
  ) {}

  list(userId: string) {
    return this.prisma.carousel.findMany({
      where: { userId, isArchived: false },
      orderBy: { updatedAt: 'desc' },
      include: {
        slides: { orderBy: { slideIndex: 'asc' } },
      },
    });
  }

  async getById(userId: string, id: string) {
    const carousel = await this.prisma.carousel.findFirst({
      where: { id, userId },
      include: { slides: { orderBy: { slideIndex: 'asc' } } },
    });
    if (!carousel) throw new NotFoundException('Carousel project not found.');
    return carousel;
  }

  async create(userId: string, dto: CreateCarouselDto) {
    return this.prisma.carousel.create({
      data: {
        userId,
        title: dto.title.trim(),
        topic: dto.topic?.trim(),
        themeConfig: dto.themeConfig as object,
        aspectRatio: dto.aspectRatio || '4:5',
        slides: {
          create: dto.slides.map((slide, idx) => ({
            slideIndex: idx,
            layoutType: slide.layoutType,
            backgroundColor: slide.backgroundColor,
            elements: slide.elements as unknown as object,
            notes: slide.notes,
          })),
        },
      },
      include: { slides: { orderBy: { slideIndex: 'asc' } } },
    });
  }

  async update(userId: string, id: string, dto: UpdateCarouselDto) {
    await this.getById(userId, id);

    return this.prisma.$transaction(async (tx) => {
      if (dto.slides) {
        await tx.carouselSlide.deleteMany({ where: { carouselId: id } });
      }

      return tx.carousel.update({
        where: { id },
        data: {
          ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
          ...(dto.topic !== undefined ? { topic: dto.topic?.trim() } : {}),
          ...(dto.themeConfig !== undefined ? { themeConfig: dto.themeConfig as object } : {}),
          ...(dto.isFavorite !== undefined ? { isFavorite: dto.isFavorite } : {}),
          ...(dto.isArchived !== undefined ? { isArchived: dto.isArchived } : {}),
          ...(dto.slides
            ? {
                slides: {
                  create: dto.slides.map((slide, idx) => ({
                    slideIndex: idx,
                    layoutType: slide.layoutType,
                    backgroundColor: slide.backgroundColor,
                    elements: slide.elements as unknown as object,
                    notes: slide.notes,
                  })),
                },
              }
            : {}),
        },
        include: { slides: { orderBy: { slideIndex: 'asc' } } },
      });
    });
  }

  async remove(userId: string, id: string) {
    await this.getById(userId, id);
    await this.prisma.carousel.delete({ where: { id } });
    return { deleted: true, id };
  }

  async generateFromTopic(userId: string, dto: GenerateCarouselDto) {
    const brand = await this.prisma.brandProfile.findFirst({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { updatedAt: 'desc' }],
    });

    const theme: CarouselThemeConfig = {
      fontFamily: brand?.fontPreference || 'Plus Jakarta Sans',
      primaryColor: brand?.primaryColor || '#7657E8',
      accentColor: brand?.accentColor || '#FF6B8A',
      textColor: '#24213A',
      authorHandle: brand?.brandName ? `@${brand.brandName.toLowerCase().replace(/\s+/g, '')}` : '@postcraft',
    };

    const { result, creditsRemaining } = await this.aiService.generateCarousel(userId, {
      topic: dto.topic,
      slideCount: dto.slideCount,
      tone: dto.tone,
      audience: dto.audience,
    });

    const slidesInput: CarouselSlideDto[] = result.slides.map((slide, index) => ({
      slideIndex: index,
      layoutType: slide.layoutType || (index === 0 ? 'COVER' : 'CONTENT'),
      backgroundColor: index === 0 ? theme.primaryColor : '#FFFFFF',
      elements: buildStructuredSlideElements({
        layoutType: slide.layoutType || (index === 0 ? 'COVER' : 'CONTENT'),
        headline: slide.headline,
        body: slide.body,
        badge: slide.badge,
        slideIndex: index,
        totalSlides: result.slides.length,
        theme,
      }),
    }));

    const carousel = await this.create(userId, {
      title: result.title || dto.topic.slice(0, 80),
      topic: dto.topic,
      themeConfig: theme,
      aspectRatio: '4:5',
      slides: slidesInput.map((s) => ({
        slideIndex: s.slideIndex,
        layoutType: s.layoutType,
        backgroundColor: s.backgroundColor,
        elements: s.elements,
      })),
    });

    return { carousel, creditsRemaining };
  }
}
