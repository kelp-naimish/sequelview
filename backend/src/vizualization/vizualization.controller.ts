import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { VizualizationService } from './vizualization.service.js';
import { CreateVizualizationDto } from './dto/create-vizualization.dto.js';
import { UpdateVizualizationDto } from './dto/update-vizualization.dto.js';
import { RunQueryDto } from './dto/run-query.dto.js';

@Controller('dashboard/:dashboardId/vizualization')
export class VizualizationController {
  constructor(private readonly vizualizationService: VizualizationService) {}

  @Get()
  listVizualizations(@Param('dashboardId') dashboardId: string) {
    return this.vizualizationService.listByDashboard(dashboardId);
  }

  @Post('new')
  createVizualizationLegacy(
    @Param('dashboardId') dashboardId: string,
    @Body() createVizualizationDto: CreateVizualizationDto,
  ) {
    return this.vizualizationService.createVizualization(dashboardId, createVizualizationDto);
  }

  @Post()
  createVizualization(
    @Param('dashboardId') dashboardId: string,
    @Body() createVizualizationDto: CreateVizualizationDto,
  ) {
    return this.vizualizationService.createVizualization(dashboardId, createVizualizationDto);
  }

  @Post('query')
  runQuery(@Body() runQueryDto: RunQueryDto) {
    return this.vizualizationService.runQuery(runQueryDto);
  }

  @Get(':vizualizationId')
  viewVizualization(
    @Param('dashboardId') dashboardId: string,
    @Param('vizualizationId') vizualizationId: string,
  ) {
    return this.vizualizationService.viewVizualization(dashboardId, vizualizationId);
  }

  @Post(':vizualizationId/new')
  createVizualizationWithParam(
    @Param('dashboardId') dashboardId: string,
    @Body() createVizualizationDto: CreateVizualizationDto,
  ) {
    return this.vizualizationService.createVizualization(dashboardId, createVizualizationDto);
  }

  @Post(':vizualizationId/query')
  runQueryWithParam(@Body() runQueryDto: RunQueryDto) {
    return this.vizualizationService.runQuery(runQueryDto);
  }

  @Patch(':vizualizationId')
  updateVizualization(
    @Param('dashboardId') dashboardId: string,
    @Param('vizualizationId') vizualizationId: string,
    @Body() updateVizualizationDto: UpdateVizualizationDto,
  ) {
    return this.vizualizationService.updateVizualization(
      dashboardId,
      vizualizationId,
      updateVizualizationDto,
    );
  }

  @Delete(':vizualizationId')
  deleteVizualization(
    @Param('dashboardId') dashboardId: string,
    @Param('vizualizationId') vizualizationId: string,
  ) {
    return this.vizualizationService.deleteVizualization(dashboardId, vizualizationId);
  }
}
