import { BadRequestException, Injectable } from '@nestjs/common';
import { CreateVizualizationDto } from './dto/create-vizualization.dto.js';
import { UpdateVizualizationDto } from './dto/update-vizualization.dto.js';
import { InjectModel } from '@nestjs/sequelize';
import { Vizualization } from '../models/vizualization.model.js';
import { DatasetPoolService } from './dataset-pool.service.js';
import { RunQueryDto } from './dto/run-query.dto.js';

@Injectable()
export class VizualizationService {

  constructor(
    @InjectModel(Vizualization) private VizualizationModel: typeof Vizualization,
    private readonly datasetPoolService: DatasetPoolService,
  ) {}

  async viewVizualization(dashboardId: string, vizualizationId: string){
    const vizualization = await this.VizualizationModel.findOne({where: {dashboardId: dashboardId, vizualizationId: vizualizationId}});

    if(!vizualization){
      throw new BadRequestException('Vizualization not found');
    }

    return vizualization;
  }

  async createVizualization(createVizualizationDto: CreateVizualizationDto) {
    const { dashboardId, vizualizationName, chartType, chartOption } = createVizualizationDto;
    const result = await this.VizualizationModel.create({dashboardId: dashboardId, vizualizationName: vizualizationName, chartType: chartType, chartOption: chartOption} as any);

    if(!result){
      throw new Error('Vizualization not created');
    }

    return result;
  }

  async runQuery(dto: RunQueryDto){
      const result = await this.datasetPoolService.executeQuery(
        dto.datasetId,
        dto.sql,
        dto.limit,
      );
  
      if(!result){
        throw new BadRequestException('Invalid Query')
      }
  
      // Response shaping belongs in the service, not the controller
      return {
        rows: result.rows,
        fields: result.fields.map((f) => f.name),
        rowCount: result.rowCount,
      };
  }
}
