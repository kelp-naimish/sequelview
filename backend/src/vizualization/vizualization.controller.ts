import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { VizualizationService } from './vizualization.service.js';
import { CreateVizualizationDto } from './dto/create-vizualization.dto.js';
import { UpdateVizualizationDto } from './dto/update-vizualization.dto.js';

@Controller('vizualization')
export class VizualizationController {
  constructor(private readonly vizualizationService: VizualizationService) {}

  @Get('/new')
  create(@Body() createVizualizationDto: CreateVizualizationDto) {
    return this.vizualizationService.create(createVizualizationDto);
  }

  
}
