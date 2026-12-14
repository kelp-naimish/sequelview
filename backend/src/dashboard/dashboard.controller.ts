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
    
  }
  
  @Post('/new')
  createDashboard(@Req() req: RequestwithUser,@Body('name') dashboardName: string, @Body('datasetName') datasetName: string) : CreateDashboardDto {
    const userId: string = req.user.userId;

    return this.dashboardService.create(dashboardName, datasetName, userId);
  }

  @Post('clone')
  CopyDashboard(@Body('dashboardId')dashboardId: string){
    return this.dashboardService.clone(dashboardId);
  }

  @Post('/share')
  shareDashboard(@Body('dashboardId')dashboardId: string){
    
  }

  @Get('/s/:id')
  publicDashboard(@Param('id') publicId: string){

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

