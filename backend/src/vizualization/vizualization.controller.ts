import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { VizualizationService } from './vizualization.service.js';
import { CreateVizualizationDto } from './dto/create-vizualization.dto.js';
import { RunQueryDto } from './dto/run-query.dto.js';


@Controller('dashboard/:dashboardId/vizualization/:vizualizationId')
export class VizualizationController {
  constructor(private readonly vizualizationService: VizualizationService) {}

  @Get()
  viewVizualization(@Param('dashboardId') dashboardId: string, @Param('vizualizationId') vizualizationId: string){
    return this.vizualizationService.viewVizualization(dashboardId, vizualizationId);
  }

  @Post('/new')
  createVizualization(@Body() createVizualizationDto: CreateVizualizationDto) {
    return this.vizualizationService.createVizualization(createVizualizationDto);
  }

  @Post('/query')
  runQuery(@Body('sql') sql: string, @Body('datasetId') datasetId: number, @Body('limit') limit: number) {
    const runQueryDto: RunQueryDto = { datasetId, sql, limit };
    return this.vizualizationService.runQuery(runQueryDto);
  }
  
}
