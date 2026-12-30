import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CarouselElement, CarouselThemeConfig } from '@postcraft/shared';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class SlideInputDto {
  @IsInt()
  @Min(0)
  slideIndex!: number;

  @IsString()
  @IsNotEmpty()
  layoutType!: string;

  @IsString()
  @IsNotEmpty()
  backgroundColor!: string;

  @IsArray()
  elements!: CarouselElement[];

  @IsOptional()
  @IsString()
  notes?: string;
}

export class CreateCarouselDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  title!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  topic?: string;

  @ApiProperty()
  @IsObject()
  themeConfig!: CarouselThemeConfig;

  @ApiPropertyOptional({ default: '4:5' })
  @IsOptional()
  @IsString()
  aspectRatio?: string;

  @ApiProperty({ type: [SlideInputDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SlideInputDto)
  slides!: SlideInputDto[];
}

export class UpdateCarouselDto {
  @IsOptional()
  @IsString()
  @MaxLength(160)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  topic?: string;

  @IsOptional()
  @IsObject()
  themeConfig?: CarouselThemeConfig;

  @IsOptional()
  @IsBoolean()
  isFavorite?: boolean;

  @IsOptional()
  @IsBoolean()
  isArchived?: boolean;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SlideInputDto)
  slides?: SlideInputDto[];
}

export class GenerateCarouselDto {
  @ApiProperty({ example: '5 API Security Hardening Habits for Modern Teams' })
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  topic!: string;

  @ApiPropertyOptional({ default: 5, minimum: 5, maximum: 10 })
  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(10)
  slideCount = 5;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(60)
  tone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  audience?: string;
}
