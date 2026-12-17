import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { DashboardService } from './dashboard.service.js';
import { CloneDashboardDto } from './dto/clone-dashboard.dto.js';
import { CreateDashboardDto } from './dto/create-dashboard.dto.js';
import { UpdateDashboardDto } from './dto/update-dashboard.dto.js';

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get()
  listDashboards() {
    return this.dashboardService.listDashboards();
  }

  @Get('/s/:id')
  publicDashboard(@Param('id') publicId: string) {
    return this.dashboardService.publicDashboard(publicId);
  }

  @Get('/:id')
  viewDashboard(@Param('id') dashboardId: string) {
    return this.dashboardService.viewDashboard(dashboardId);
  }

  @Post('/new')
  createDashboard(@Body() body: CreateDashboardDto & { name?: string }) {
    return this.dashboardService.createDashboard({
      dashboardName: body.dashboardName || body.name || 'Untitled Dashboard',
      datasetName: body.datasetName,
      datasetId: body.datasetId,
      description: body.description,
      isFavorite: body.isFavorite,
    });
  }

  @Post()
  createDashboardRoot(@Body() body: CreateDashboardDto & { name?: string }) {
    return this.createDashboard(body);
  }

  @Patch('/:id')
  updateDashboard(
    @Param('id') dashboardId: string,
    @Body() updateDashboardDto: UpdateDashboardDto,
  ) {
    return this.dashboardService.updateDashboard(dashboardId, updateDashboardDto);
  }

  @Delete('/:id')
  deleteDashboard(@Param('id') dashboardId: string) {
    return this.dashboardService.deleteDashboard(dashboardId);
  }

  @Post('/clone')
  cloneDashboard(@Body() cloneDashboardDto: CloneDashboardDto) {
    return this.dashboardService.cloneDashboard(cloneDashboardDto);
  }

  @Post('/share')
  shareDashboard(@Body('dashboardId') dashboardId: string) {
    return this.dashboardService.shareDashboard(dashboardId);
  }
}
