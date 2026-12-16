import { z } from 'zod';
import { POST_TONES } from '../constants';

export const postLengthSchema = z.enum(['SHORT', 'MEDIUM', 'LONG']);
export const postStatusSchema = z.enum(['DRAFT', 'READY', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED']);
export const rewriteModeSchema = z.enum([
  'REWRITE',
  'IMPROVE_GRAMMAR',
  'SHORTEN',
  'EXPAND',
  'REGENERATE_HOOK',
  'REGENERATE_BODY',
  'REGENERATE_CTA',
]);

export const generatePostSchema = z.object({
  topic: z.string().trim().min(3, 'Topic must be at least 3 characters').max(500),
  audience: z.string().trim().max(200).optional(),
  tone: z.enum(POST_TONES).default('Professional'),
  length: postLengthSchema.default('MEDIUM'),
  language: z.string().trim().min(2).max(40).default('English'),
  instructions: z.string().trim().max(1000).optional(),
  writingSample: z.string().trim().max(3000).optional(),
  variations: z.number().int().min(1).max(3).default(1),
  useBrandProfile: z.boolean().default(true),
});

export const rewritePostSchema = z.object({
  mode: rewriteModeSchema,
  hook: z.string().trim().max(500).optional(),
  content: z.string().trim().min(5, 'Content is required').max(5000),
  cta: z.string().trim().max(500).optional(),
  tone: z.enum(POST_TONES).optional(),
  instructions: z.string().trim().max(600).optional(),
});

export const generateHooksSchema = z.object({
  topic: z.string().trim().min(3).max(500),
  audience: z.string().trim().max(200).optional(),
  tone: z.enum(POST_TONES).default('Professional'),
});

export const generateHashtagsSchema = z.object({
  topic: z.string().trim().min(3).max(500),
  content: z.string().trim().max(5000).optional(),
  count: z.number().int().min(3).max(15).default(6),
});

export const createPostSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(160),
  topic: z.string().trim().max(500).optional(),
  hook: z.string().trim().max(600).optional(),
  content: z.string().trim().min(1, 'Post content is required').max(6000),
  formattedText: z.string().trim().max(7000).optional(),
  keyTakeaway: z.string().trim().max(600).optional(),
  cta: z.string().trim().max(600).optional(),
  hashtags: z.array(z.string().trim().max(60)).max(20).optional(),
  tone: z.string().trim().max(60).optional(),
  audience: z.string().trim().max(200).optional(),
  language: z.string().trim().max(40).default('English'),
  status: postStatusSchema.default('DRAFT'),
  changeNote: z.string().trim().max(200).optional(),
});

export const updatePostSchema = createPostSchema.partial().extend({
  saveVersion: z.boolean().optional(),
  isFavorite: z.boolean().optional(),
  isArchived: z.boolean().optional(),
  folderId: z.string().uuid().nullable().optional(),
});

export type GeneratePostInput = z.infer<typeof generatePostSchema>;
export type RewritePostInput = z.infer<typeof rewritePostSchema>;
export type GenerateHooksInput = z.infer<typeof generateHooksSchema>;
export type GenerateHashtagsInput = z.infer<typeof generateHashtagsSchema>;
export type CreatePostInput = z.infer<typeof createPostSchema>;
export type UpdatePostInput = z.infer<typeof updatePostSchema>;
