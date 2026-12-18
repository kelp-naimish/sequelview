import { Body, Controller, Delete, Param, Patch, Post } from '@nestjs/common';
import { VizualizationService } from './vizualization.service.js';
import { CreateVizualizationDto } from './dto/create-vizualization.dto.js';
import { UpdateVizualizationDto } from './dto/update-vizualization.dto.js';

@Controller('dashboard/:dashboardId/vizualization')
export class VizualizationController {
  constructor(private readonly vizualizationService: VizualizationService) {}

  @Post()
  createVizualization(
    @Param('dashboardId') dashboardId: string,
    @Body() dto: CreateVizualizationDto,
  ) {
    return this.vizualizationService.createVizualization(dashboardId, dto);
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
