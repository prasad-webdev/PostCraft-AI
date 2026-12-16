export interface GeneratedPostStructure {
  hook: string;
  mainContent: string;
  keyTakeaway: string;
  cta: string;
  hashtags: string[];
  fullPost: string;
}

export interface PostVersionDto {
  id: string;
  postId: string;
  versionNumber: number;
  hook: string | null;
  content: string;
  cta: string | null;
  hashtags: string[];
  changeNote: string | null;
  createdAt: string;
}

export interface PostDto {
  id: string;
  userId: string;
  folderId: string | null;
  title: string;
  topic: string | null;
  hook: string | null;
  content: string;
  formattedText: string | null;
  keyTakeaway: string | null;
  cta: string | null;
  hashtags: string[];
  tone: string | null;
  audience: string | null;
  language: string;
  status: 'DRAFT' | 'READY' | 'SCHEDULED' | 'PUBLISHED' | 'ARCHIVED';
  isFavorite: boolean;
  isArchived: boolean;
  analysisScore: number | null;
  analysisData: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
  versions?: PostVersionDto[];
}

export interface UsageLogDto {
  id: string;
  action: string;
  creditsDelta: number;
  balanceAfter: number;
  referenceType: string | null;
  referenceId: string | null;
  description: string;
  createdAt: string;
}
