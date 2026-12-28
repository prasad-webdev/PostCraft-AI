import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

const FORMAT_OPERATIONS = [
  'bold',
  'italic',
  'boldItalic',
  'monospace',
  'heading',
  'bullets',
  'numbered',
  'spacing',
  'clear',
] as const;

export class TransformTextDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(8000)
  text!: string;

  @ApiProperty({ enum: FORMAT_OPERATIONS })
  @IsIn(FORMAT_OPERATIONS)
  operation!: (typeof FORMAT_OPERATIONS)[number];

  @ApiPropertyOptional({ default: '•' })
  @IsOptional()
  @IsString()
  @MaxLength(4)
  bulletChar?: string;
}

export class SaveFormattedPostDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  title!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(8000)
  formattedText!: string;
}
