import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Vizualization } from '../models/vizualization.model.js';
import { CreateVizualizationDto } from './dto/create-vizualization.dto.js';
import { UpdateVizualizationDto } from './dto/update-vizualization.dto.js';

@Injectable()
export class VizualizationService {
  constructor(@InjectModel(Vizualization) private readonly vizualizationModel: typeof Vizualization) {}

  private async findVizualization(dashboardId: string, vizualizationId: string) {
    const vizualization = await this.vizualizationModel.findOne({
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
    const count = await this.vizualizationModel.count({
      where: { dashboardId: targetDashboardId },
    });

    return this.vizualizationModel.create({
      dashboardId: targetDashboardId,
      vizualizationName: createVizualizationDto.vizualizationName,
      chartType: createVizualizationDto.chartType,
      query: createVizualizationDto.query ?? '',
      chartOption: createVizualizationDto.chartOption ?? {},
      position: createVizualizationDto.position ?? count,
    } as any);
  }

  async updateVizualization(
    dashboardId: string,
    vizualizationId: string,
    dto: UpdateVizualizationDto,
  ) {
    const existing = await this.findVizualization(dashboardId, vizualizationId);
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
    const existing = await this.findVizualization(dashboardId, vizualizationId);
    await existing.destroy();
    return { deleted: true, vizualizationId };
  }
}
