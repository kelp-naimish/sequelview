import { Controller, Get, Post, Body, Patch, Param, Delete , Req} from '@nestjs/common';
import { DashboardService } from './dashboard.service.js';
import { CreateDashboardDto } from './dto/create-dashboard.dto.js';
import { UpdateDashboardDto } from './dto/update-dashboard.dto.js';
import { Request } from '@nestjs/common';


interface RequestwithUser extends Request{
  user : {
    userId: string
  }
}

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('/:id')
  viewDashboard(@Param('id') dashboardId: string){
    return this.dashboardService.viewDashboard(dashboardId);
  }
  
  @Post('/new')
  createDashboard(@Body('userId') userId: string,@Body('name') dashboardName: string, @Body('datasetName') datasetName: string) {
    // const userId: string = req.user.userId;
    return this.dashboardService.createDashboard({dashboardName: dashboardName, datasetName: datasetName, userId: userId});
  }

  @Post('clone')
  cloneDashboard(@Body('dashboardId')dashboardId: string){
    return this.dashboardService.cloneDashboard({dashboardId: dashboardId});
  }

  @Post('/share')
  shareDashboard(@Body('dashboardId')dashboardId: string){
    return this.dashboardService.shareDashboard(dashboardId);
  }

  @Get('/s/:id')
  publicDashboard(@Param('id') publicId: string){
    return this.dashboardService.publicDashboard(publicId);
  }


  /* @Get()
  findAll() {
    return this.dashboardService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.dashboardService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateDashboardDto: UpdateDashboardDto) {
    return this.dashboardService.update(+id, updateDashboardDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.dashboardService.remove(+id);
  } */
}

