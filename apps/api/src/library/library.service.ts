import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ContentResourceType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class LibraryService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview(
    userId: string,
    query: {
      search?: string;
      type?: ContentResourceType;
      folderId?: string;
      tagId?: string;
      favoriteOnly?: boolean;
      archived?: boolean;
      sort?: 'newest' | 'oldest' | 'title';
    },
  ) {
    const isArchived = query.archived ?? false;
    const search = query.search?.trim();

    let taggedResourceIds: Set<string> | null = null;
    if (query.tagId) {
      const links = await this.prisma.contentTagLink.findMany({
        where: { tagId: query.tagId, tag: { userId } },
        select: { resourceId: true },
      });
      taggedResourceIds = new Set(links.map((l) => l.resourceId));
    }

    const [posts, images, carousels, folders, tags, tagLinks] = await Promise.all([
      !query.type || query.type === ContentResourceType.POST
        ? this.prisma.post.findMany({
            where: {
              userId,
              isArchived,
              ...(query.favoriteOnly ? { isFavorite: true } : {}),
              ...(query.folderId ? { folderId: query.folderId } : {}),
              ...(search
                ? {
                    OR: [
                      { title: { contains: search, mode: 'insensitive' } },
                      { content: { contains: search, mode: 'insensitive' } },
                    ],
                  }
                : {}),
            },
          })
        : Promise.resolve([]),
      !query.type || query.type === ContentResourceType.IMAGE
        ? this.prisma.image.findMany({
            where: {
              userId,
              isArchived,
              ...(query.favoriteOnly ? { isFavorite: true } : {}),
              ...(query.folderId ? { folderId: query.folderId } : {}),
              ...(search
                ? {
                    OR: [
                      { title: { contains: search, mode: 'insensitive' } },
                      { prompt: { contains: search, mode: 'insensitive' } },
                    ],
                  }
                : {}),
            },
          })
        : Promise.resolve([]),
      !query.type || query.type === ContentResourceType.CAROUSEL
        ? this.prisma.carousel.findMany({
            where: {
              userId,
              isArchived,
              ...(query.favoriteOnly ? { isFavorite: true } : {}),
              ...(query.folderId ? { folderId: query.folderId } : {}),
              ...(search ? { title: { contains: search, mode: 'insensitive' } } : {}),
            },
            include: { _count: { select: { slides: true } } },
          })
        : Promise.resolve([]),
      this.prisma.contentFolder.findMany({ where: { userId }, orderBy: { name: 'asc' } }),
      this.prisma.contentTag.findMany({ where: { userId }, orderBy: { name: 'asc' } }),
      this.prisma.contentTagLink.findMany({
        where: { tag: { userId } },
        include: { tag: true },
      }),
    ]);

    const tagsByResource = new Map<string, Array<{ id: string; name: string; color: string }>>();
    for (const link of tagLinks) {
      const arr = tagsByResource.get(link.resourceId) || [];
      arr.push({ id: link.tag.id, name: link.tag.name, color: link.tag.color });
      tagsByResource.set(link.resourceId, arr);
    }

    let items = [
      ...posts.map((p) => ({
        id: p.id,
        resourceType: ContentResourceType.POST,
        title: p.title,
        subtitle: p.formattedText ? 'Formatted Post' : `Post · ${p.status}`,
        preview: p.content.slice(0, 140),
        fullPost:
          p.formattedText ||
          [p.hook, p.content, p.keyTakeaway, p.cta, (p.hashtags || []).join(' ')]
            .map((s) => (s || '').trim())
            .filter(Boolean)
            .join('\n\n'),
        folderId: p.folderId,
        isFavorite: p.isFavorite,
        isArchived: p.isArchived,
        tags: tagsByResource.get(p.id) || [],
        updatedAt: p.updatedAt.toISOString(),
      })),
      ...images.map((i) => ({
        id: i.id,
        resourceType: ContentResourceType.IMAGE,
        title: i.title,
        subtitle: `${i.style} · ${i.aspectRatio}`,
        preview: i.storageUrl,
        fullPost: '',
        folderId: i.folderId,
        isFavorite: i.isFavorite,
        isArchived: i.isArchived,
        tags: tagsByResource.get(i.id) || [],
        updatedAt: i.updatedAt.toISOString(),
      })),
      ...carousels.map((c) => ({
        id: c.id,
        resourceType: ContentResourceType.CAROUSEL,
        title: c.title,
        subtitle: `Carousel · ${c._count.slides} slide(s)`,
        preview: c.topic || 'Editable slide deck',
        fullPost: '',
        folderId: c.folderId,
        isFavorite: c.isFavorite,
        isArchived: c.isArchived,
        tags: tagsByResource.get(c.id) || [],
        updatedAt: c.updatedAt.toISOString(),
      })),
    ];

    if (taggedResourceIds) {
      items = items.filter((item) => taggedResourceIds!.has(item.id));
    }

    items.sort((a, b) => {
      if (query.sort === 'title') return a.title.localeCompare(b.title);
      if (query.sort === 'oldest') {
        return new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
      }
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

    return { items, folders, tags };
  }

  async createFolder(userId: string, name: string, color = '#7657E8') {
    const clean = name.trim();
    if (!clean) throw new BadRequestException('Folder name is required.');
    return this.prisma.contentFolder.upsert({
      where: { userId_name: { userId, name: clean } },
      update: { color },
      create: { userId, name: clean, color },
    });
  }

  async deleteFolder(userId: string, folderId: string) {
    const folder = await this.prisma.contentFolder.findFirst({ where: { id: folderId, userId } });
    if (!folder) throw new NotFoundException('Folder not found.');
    await this.prisma.contentFolder.delete({ where: { id: folderId } });
    return { deleted: true };
  }

  async createTag(userId: string, name: string, color = '#A78BFA') {
    const clean = name.trim().toLowerCase();
    if (!clean) throw new BadRequestException('Tag name is required.');
    return this.prisma.contentTag.upsert({
      where: { userId_name: { userId, name: clean } },
      update: { color },
      create: { userId, name: clean, color },
    });
  }

  async assignTag(userId: string, tagId: string, resourceType: ContentResourceType, resourceId: string) {
    const tag = await this.prisma.contentTag.findFirst({ where: { id: tagId, userId } });
    if (!tag) throw new NotFoundException('Tag not found.');
    await this.assertResourceOwnership(userId, resourceType, resourceId);

    return this.prisma.contentTagLink.upsert({
      where: { tagId_resourceType_resourceId: { tagId, resourceType, resourceId } },
      update: {},
      create: { tagId, resourceType, resourceId },
    });
  }

  private async assertResourceOwnership(
    userId: string,
    resourceType: ContentResourceType,
    resourceId: string,
  ) {
    if (resourceType === ContentResourceType.POST) {
      const p = await this.prisma.post.findFirst({ where: { id: resourceId, userId } });
      if (!p) throw new NotFoundException('Post not found.');
    } else if (resourceType === ContentResourceType.IMAGE) {
      const img = await this.prisma.image.findFirst({ where: { id: resourceId, userId } });
      if (!img) throw new NotFoundException('Image not found.');
    } else if (resourceType === ContentResourceType.CAROUSEL) {
      const c = await this.prisma.carousel.findFirst({ where: { id: resourceId, userId } });
      if (!c) throw new NotFoundException('Carousel not found.');
    } else {
      throw new BadRequestException('Unsupported resource type.');
    }
  }

  async updateResourceFlags(
    userId: string,
    resourceType: ContentResourceType,
    resourceId: string,
    patch: { isFavorite?: boolean; isArchived?: boolean; folderId?: string | null },
  ) {
    await this.assertResourceOwnership(userId, resourceType, resourceId);
    if (patch.folderId) {
      const folder = await this.prisma.contentFolder.findFirst({
        where: { id: patch.folderId, userId },
      });
      if (!folder) throw new NotFoundException('Folder not found.');
    }

    if (resourceType === ContentResourceType.POST) {
      return this.prisma.post.update({ where: { id: resourceId }, data: patch });
    }
    if (resourceType === ContentResourceType.IMAGE) {
      return this.prisma.image.update({ where: { id: resourceId }, data: patch });
    }
    return this.prisma.carousel.update({ where: { id: resourceId }, data: patch });
  }

  async duplicateResource(userId: string, resourceType: ContentResourceType, resourceId: string) {
    await this.assertResourceOwnership(userId, resourceType, resourceId);

    if (resourceType === ContentResourceType.POST) {
      const p = await this.prisma.post.findUniqueOrThrow({ where: { id: resourceId } });
      return this.prisma.post.create({
        data: {
          userId,
          folderId: p.folderId,
          title: `${p.title} (Copy)`,
          topic: p.topic,
          hook: p.hook,
          content: p.content,
          formattedText: p.formattedText,
          keyTakeaway: p.keyTakeaway,
          cta: p.cta,
          hashtags: p.hashtags,
          tone: p.tone,
          audience: p.audience,
          language: p.language,
        },
      });
    }

    if (resourceType === ContentResourceType.CAROUSEL) {
      const c = await this.prisma.carousel.findUniqueOrThrow({
        where: { id: resourceId },
        include: { slides: true },
      });
      return this.prisma.carousel.create({
        data: {
          userId,
          folderId: c.folderId,
          title: `${c.title} (Copy)`,
          topic: c.topic,
          themeConfig: c.themeConfig as object,
          aspectRatio: c.aspectRatio,
          slides: {
            create: c.slides.map((s) => ({
              slideIndex: s.slideIndex,
              layoutType: s.layoutType,
              backgroundColor: s.backgroundColor,
              elements: s.elements as object,
              notes: s.notes,
            })),
          },
        },
      });
    }

    throw new BadRequestException('Images cannot be duplicated directly.');
  }
}
