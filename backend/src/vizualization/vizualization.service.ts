import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Vizualization } from '../models/vizualization.model.js';
import { DatasetPoolService } from './dataset-pool.service.js';
import { CreateVizualizationDto } from './dto/create-vizualization.dto.js';
import { RunQueryDto } from './dto/run-query.dto.js';
import { UpdateVizualizationDto } from './dto/update-vizualization.dto.js';

@Injectable()
export class VizualizationService {
  constructor(
    @InjectModel(Vizualization) private VizualizationModel: typeof Vizualization,
    private readonly datasetPoolService: DatasetPoolService,
  ) {}

  async listByDashboard(dashboardId: string) {
    return this.VizualizationModel.findAll({
      where: { dashboardId },
      order: [
        ['position', 'ASC'],
        ['created_at', 'ASC'],
      ],
    });
  }

  async viewVizualization(dashboardId: string, vizualizationId: string) {
    const vizualization = await this.VizualizationModel.findOne({
      where: { dashboardId, vizualizationId },
    });

    if (!vizualization) {
      throw new NotFoundException('Vizualization not found');
    }

    return vizualization;
  }

  async createVizualization(
    dashboardId: string,
    createVizualizationDto: CreateVizualizationDto,
  ) {
    const targetDashboardId = createVizualizationDto.dashboardId || dashboardId;
    const count = await this.VizualizationModel.count({
      where: { dashboardId: targetDashboardId },
    });

    const result = await this.VizualizationModel.create({
      dashboardId: targetDashboardId,
      vizualizationName: createVizualizationDto.vizualizationName,
      chartType: createVizualizationDto.chartType,
      query: createVizualizationDto.query ?? '',
      chartOption: createVizualizationDto.chartOption ?? {},
      position: createVizualizationDto.position ?? count,
    } as any);

    if (!result) {
      throw new BadRequestException('Vizualization not created');
    }

    return result;
  }

  async updateVizualization(
    dashboardId: string,
    vizualizationId: string,
    dto: UpdateVizualizationDto,
  ) {
    const existing = await this.viewVizualization(dashboardId, vizualizationId);
    await existing.update({
      vizualizationName: dto.vizualizationName ?? existing.vizualizationName,
      chartType: dto.chartType ?? existing.chartType,
      query: dto.query ?? existing.query,
      chartOption:
        dto.chartOption !== undefined
          ? { ...existing.chartOption, ...dto.chartOption }
          : existing.chartOption,
      position: dto.position ?? existing.position,
    });
    return existing;
  }

  async deleteVizualization(dashboardId: string, vizualizationId: string) {
    const existing = await this.viewVizualization(dashboardId, vizualizationId);
    await existing.destroy();
    return { deleted: true, vizualizationId };
  }

  async runQuery(dto: RunQueryDto) {
    return this.datasetPoolService.executeQuery(dto.datasetId, dto.sql, dto.limit);
  }
}
