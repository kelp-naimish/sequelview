import { BadRequestException, Inject,Injectable } from '@nestjs/common';
import { CreateDashboardDto } from './dto/create-dashboard.dto.js';
import {CloneDashboardDto} from './dto/clone-dashboard.dto.js';
import { uuidToSlug } from '../utils/uuid-slug.util.js';
import { slugToUuid } from '../utils/uuid-slug.util.js';
import { InjectModel } from '@nestjs/sequelize';
import { Dashboard } from '../models/dashboard.model.js';
import moment from 'moment';
import { Vizualization } from '../models/vizualization.model.js';

@Injectable()
export class DashboardService {
  private readonly datasetNameToIdMapping: {[key: string]:number} = {
    'netflix': 1,
    'ecommerce': 2,
    'student': 3,
    'zomato': 4
  }

  constructor (@InjectModel(Dashboard)private DashboardModel: typeof Dashboard, @InjectModel(Vizualization)private VizualizationModel: typeof Vizualization){}

  async viewDashboard(dashboardId: string){
    const dashboard = await this.DashboardModel.findOne({dashboardId:dashboardId} as any);

  }
  
  async createDashboard(createDashboardDto: CreateDashboardDto){
    const { dashboardName, datasetName, userId } = createDashboardDto;
    const datasetId: number = this.datasetNameToIdMapping[datasetName];

    if(!datasetId){
      throw new BadRequestException('Unknown Dataset: ${datasetName}')
    }

    const result = await this.DashboardModel.create({dashboardName: dashboardName, datasetId: datasetId, userId: userId} as any);    

    if(!result){
      throw new BadRequestException('Dashboard not created')
    }
  }

  async cloneDashboard(cloneDashboardDto: CloneDashboardDto){
    const { dashboardId } = cloneDashboardDto;
    const dashboardToClone = await this.DashboardModel.findOne({where: {dashboardId: dashboardId}});

    const vizualizationToClone = await this.VizualizationModel.findAll({where: {dashboardId: dashboardId}});

    if(!dashboardToClone){
        throw new BadRequestException('Dashboard not found');
    }

    const newDashboard = await this.DashboardModel.create({dashboardName: dashboardToClone.dashboardName, datasetId: dashboardToClone.datasetId, userId: dashboardToClone.userId} as any);

    if(!newDashboard){
        throw new BadRequestException('Dashboard not created');
    }

    for(const viz of vizualizationToClone){
        const vizResult = await this.VizualizationModel.create({vizualizationName: viz.vizualizationName, chartType: viz.chartType, query: viz.query, chartOption: viz.chartOption, dashboardId: newDashboard.dashboardId} as any);
        if(!vizResult){
          throw new BadRequestException('Clone Vizualization not created')
        }
    }
  }

  async shareDashboard(dashboardId: string){
    const public_id = uuidToSlug(dashboardId);
    const user = await this.DashboardModel.findOne({where: {dashboardId: dashboardId}});

    if(!user){
      throw new BadRequestException('Dashboard not found');
    }

    await this.DashboardModel.update({publicId: public_id}, {where: {dashboardId: dashboardId}});
  }

  async publicDashboard(public_id: string){
    const dashboardId = slugToUuid(public_id);

    const dashboard = await this.DashboardModel.findOne({dashboardId:dashboardId} as any);

    if(!dashboard){
      throw new BadRequestException('Dashboard Not Found')
    }
  }
  
}
