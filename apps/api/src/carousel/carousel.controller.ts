import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/auth.decorator';
import { CarouselService } from './carousel.service';
import { CreateCarouselDto, GenerateCarouselDto, UpdateCarouselDto } from './dto/carousel.dto';

@ApiTags('Carousel Maker')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('carousels')
export class CarouselController {
  constructor(private readonly carouselService: CarouselService) {}

  @Get()
  @ApiOperation({ summary: 'List user carousel projects with structured slides' })
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.carouselService.list(user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single carousel project by ID' })
  getOne(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.carouselService.getById(user.id, id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a structured carousel project' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateCarouselDto) {
    return this.carouselService.create(user.id, dto);
  }

  @Post('generate')
  @ApiOperation({ summary: 'Generate 5-10 structured carousel slides from a topic using AI (5 credits)' })
  generate(@CurrentUser() user: AuthenticatedUser, @Body() dto: GenerateCarouselDto) {
    return this.carouselService.generateFromTopic(user.id, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update carousel metadata and structured slides' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCarouselDto,
  ) {
    return this.carouselService.update(user.id, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a carousel project owned by the authenticated user' })
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.carouselService.remove(user.id, id);
  }
}
