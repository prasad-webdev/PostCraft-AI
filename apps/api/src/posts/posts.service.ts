import { Injectable, NotFoundException } from '@nestjs/common';
import { PostStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePostDto, UpdatePostDto } from './dto/post.dto';

@Injectable()
export class PostsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string, filters?: { status?: PostStatus; search?: string; archived?: boolean }) {
    const where: Prisma.PostWhereInput = {
      userId,
      isArchived: filters?.archived ?? false,
      ...(filters?.status ? { status: filters.status } : {}),
      ...(filters?.search
        ? {
            OR: [
              { title: { contains: filters.search, mode: 'insensitive' } },
              { content: { contains: filters.search, mode: 'insensitive' } },
              { topic: { contains: filters.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    return this.prisma.post.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      include: {
        versions: {
          orderBy: { versionNumber: 'desc' },
          take: 5,
        },
      },
    });
  }

  async getById(userId: string, id: string) {
    const post = await this.prisma.post.findFirst({
      where: { id, userId },
      include: {
        versions: {
          orderBy: { versionNumber: 'desc' },
        },
      },
    });

    if (!post) {
      throw new NotFoundException('Post not found.');
    }
    return post;
  }

  async create(userId: string, dto: CreatePostDto) {
    return this.prisma.$transaction(async (tx) => {
      const post = await tx.post.create({
        data: {
          userId,
          title: dto.title.trim(),
          topic: dto.topic?.trim(),
          hook: dto.hook?.trim(),
          content: dto.content,
          formattedText: dto.formattedText,
          keyTakeaway: dto.keyTakeaway?.trim(),
          cta: dto.cta?.trim(),
          hashtags: dto.hashtags ?? [],
          tone: dto.tone,
          audience: dto.audience,
          language: dto.language ?? 'English',
          status: dto.status ?? PostStatus.DRAFT,
        },
      });

      await tx.postVersion.create({
        data: {
          postId: post.id,
          versionNumber: 1,
          hook: post.hook,
          content: post.content,
          cta: post.cta,
          hashtags: post.hashtags,
          changeNote: dto.changeNote || 'Initial draft',
        },
      });

      return tx.post.findUniqueOrThrow({
        where: { id: post.id },
        include: { versions: { orderBy: { versionNumber: 'desc' } } },
      });
    });
  }

  async update(userId: string, id: string, dto: UpdatePostDto) {
    const existing = await this.getById(userId, id);
    const { saveVersion, changeNote, ...fields } = dto;

    if (fields.folderId) {
      const folder = await this.prisma.contentFolder.findFirst({
        where: { id: fields.folderId, userId },
      });
      if (!folder) throw new NotFoundException('Target folder not found.');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.post.update({
        where: { id: existing.id },
        data: fields,
      });

      if (saveVersion) {
        const latestVersion = await tx.postVersion.findFirst({
          where: { postId: existing.id },
          orderBy: { versionNumber: 'desc' },
        });

        await tx.postVersion.create({
          data: {
            postId: existing.id,
            versionNumber: (latestVersion?.versionNumber ?? 0) + 1,
            hook: updated.hook,
            content: updated.content,
            cta: updated.cta,
            hashtags: updated.hashtags,
            changeNote: changeNote || 'Saved revision',
          },
        });
      }

      return tx.post.findUniqueOrThrow({
        where: { id: existing.id },
        include: { versions: { orderBy: { versionNumber: 'desc' } } },
      });
    });
  }

  async restoreVersion(userId: string, postId: string, versionId: string) {
    const post = await this.getById(userId, postId);
    const version = post.versions.find((v) => v.id === versionId);
    if (!version) {
      throw new NotFoundException('Post version not found.');
    }

    return this.update(userId, post.id, {
      hook: version.hook ?? undefined,
      content: version.content,
      cta: version.cta ?? undefined,
      hashtags: version.hashtags,
      saveVersion: true,
      changeNote: `Restored from v${version.versionNumber}`,
    });
  }

  async remove(userId: string, id: string) {
    await this.getById(userId, id);
    await this.prisma.post.delete({ where: { id } });
    return { deleted: true, id };
  }
}
