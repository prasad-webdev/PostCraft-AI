export type CarouselElementType = 'text' | 'shape' | 'icon' | 'image';

export interface CarouselElement {
  id: string;
  type: CarouselElementType;
  x: number;
  y: number;
  width: number;
  height: number;
  text?: string;
  fontSize?: number;
  fontFamily?: string;
  fontWeight?: 'normal' | 'bold';
  color?: string;
  align?: 'left' | 'center' | 'right';
  shapeKind?: 'rect' | 'circle' | 'pill';
  fillColor?: string;
  opacity?: number;
  iconName?: 'sparkles' | 'shield' | 'code' | 'rocket' | 'check' | 'layers';
  imageUrl?: string;
}

export interface CarouselSlideDto {
  id?: string;
  slideIndex: number;
  layoutType: string;
  backgroundColor: string;
  elements: CarouselElement[];
  notes?: string | null;
}

export interface CarouselThemeConfig {
  fontFamily: string;
  primaryColor: string;
  accentColor: string;
  textColor: string;
  authorHandle?: string;
}

export interface CarouselDto {
  id: string;
  userId: string;
  folderId: string | null;
  title: string;
  topic: string | null;
  themeConfig: CarouselThemeConfig;
  aspectRatio: string;
  isFavorite: boolean;
  isArchived: boolean;
  slides: CarouselSlideDto[];
  createdAt: string;
  updatedAt: string;
}
