import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IMAGE_STYLES } from '@postcraft/shared';
import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

const ASPECT_RATIOS = ['1:1', '4:5', '1.91:1', '9:16'] as const;

export class GenerateImageDto {
  @ApiProperty({ example: 'Modern minimalist abstract network nodes representing API security' })
  @IsString()
  @IsNotEmpty()
  @MinLength(4)
  @MaxLength(1000)
  prompt!: string;

  @ApiPropertyOptional({ enum: IMAGE_STYLES, default: 'Professional' })
  @IsOptional()
  @IsIn(IMAGE_STYLES)
  style: (typeof IMAGE_STYLES)[number] = 'Professional';

  @ApiPropertyOptional({ enum: ASPECT_RATIOS, default: '1:1' })
  @IsOptional()
  @IsIn(ASPECT_RATIOS)
  aspectRatio: (typeof ASPECT_RATIOS)[number] = '1:1';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(12000000)
  referenceImageDataUrl?: string;
}
