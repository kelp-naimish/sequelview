import { BadRequestException, Inject,Injectable } from '@nestjs/common';
import { CreateDashboardDto } from './dto/create-dashboard.dto.js';
import { UpdateDashboardDto } from './dto/update-dashboard.dto.js';
import { Pool } from 'pg';
import { APP_DB_POOL } from '../database/database.module.js';
import { uuidToSlug } from '../../utils/uuid-slug.util.js';
import { slugToUuid } from '../../utils/uuid-slug.util.js';

@Injectable()
export class DashboardService {
  private readonly datasetNameToIdMapping: {[key: string]:number} = {
    'netflix': 1,
    'ecommerce': 2,
    'student': 3,
    'zomato': 4
  }

  constructor (@Inject(APP_DB_POOL) private readonly pool: Pool){}

  async createDashboard(dashboardName: string, datasetName: string,userID: string){
    const datasetId: number = this.datasetNameToIdMapping[datasetName];

    if(!datasetId){
      throw new BadRequestException('Unknown Dataset: ${datasetName}')
    }

    const now: string = new Date().toISOString().replace('T',' ').slice(0,-1);


    const query: string = 'INSERT INTO (name,dataset_id,user_id,created_at,updated_at) VALUES ($1,datasetId,$3,createdAt,createdAt)';
  }

  async cloneDashboard(dashboardId: string){

  }

  async shareDashboard(dashboardId: string){
    const public_id = uuidToSlug(dashboardId);
  }

  async publicDashboard(public_id: string){
    const dashboardId = slugToUuid()
  }
  
}
