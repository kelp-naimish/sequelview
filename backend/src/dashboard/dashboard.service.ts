import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Dashboard } from '../models/dashboard.model.js';
import { Vizualization } from '../models/vizualization.model.js';
import { slugToUuid, uuidToSlug } from '../utils/uuid-slug.util.js';
import { DatasetPoolService } from '../vizualization/dataset-pool.service.js';
import { CloneDashboardDto } from './dto/clone-dashboard.dto.js';
import { CreateDashboardDto } from './dto/create-dashboard.dto.js';
import { UpdateDashboardDto } from './dto/update-dashboard.dto.js';

@Injectable()
export class DashboardService {
  constructor(
    @InjectModel(Dashboard) private readonly dashboardModel: typeof Dashboard,
    @InjectModel(Vizualization) private readonly vizualizationModel: typeof Vizualization,
    private readonly datasetPoolService: DatasetPoolService,
  ) {}

  async listDashboards() {
    const dashboards = await this.dashboardModel.findAll({
      include: [Vizualization],
      order: [['updated_at', 'DESC']],
    });
    return dashboards.map((d) => this.serializeDashboard(d));
  }

  async viewDashboard(dashboardId: string) {
    const dashboard = await this.findDashboard({ dashboardId }, true);
    return this.serializeDashboard(dashboard);
  }

  async createDashboard(dto: CreateDashboardDto) {
    const rawDataset = dto.datasetId ?? dto.datasetName ?? '';
    const resolvedDatasetId = this.datasetPoolService.resolveDatasetId(rawDataset);
    if (!resolvedDatasetId) {
      throw new BadRequestException(`Unknown dataset: ${String(rawDataset || 'unspecified')}`);
    }

    const datasetCfg = this.datasetPoolService.getDatasetConfig(resolvedDatasetId);
    const created = await this.dashboardModel.create({
      dashboardName: dto.dashboardName.trim(),
      datasetId: resolvedDatasetId,
      description:
        dto.description ??
        `Live analytics workspace connected to ${datasetCfg?.name ?? 'PostgreSQL'}.`,
      publicId: null,
      isFavorite: dto.isFavorite ?? false,
    } as any);

    return this.viewDashboard(created.dashboardId);
  }

  async updateDashboard(dashboardId: string, dto: UpdateDashboardDto) {
    const dashboard = await this.findDashboard({ dashboardId });
    await dashboard.update({
      dashboardName: dto.dashboardName ?? dashboard.dashboardName,
      description: dto.description ?? dashboard.description,
      isFavorite: dto.isFavorite ?? dashboard.isFavorite,
      datasetId: dto.datasetId ?? dashboard.datasetId,
    });

    if (dto.chartOrder?.length) {
      await Promise.all(
        dto.chartOrder.map((vizualizationId, position) =>
          this.vizualizationModel.update(
            { position },
            { where: { dashboardId, vizualizationId } },
          ),
        ),
      );
    }

    return this.viewDashboard(dashboardId);
  }

  async deleteDashboard(dashboardId: string) {
    const dashboard = await this.findDashboard({ dashboardId });
    await this.vizualizationModel.destroy({ where: { dashboardId } });
    await dashboard.destroy();
    return { deleted: true, dashboardId };
  }

  async cloneDashboard({ dashboardId }: CloneDashboardDto) {
    const source = await this.findDashboard({ dashboardId }, true);
    const copy = await this.dashboardModel.create({
      dashboardName: `${source.dashboardName} (Copy)`,
      datasetId: source.datasetId,
      description: source.description,
      isFavorite: false,
      userId: source.userId,
      publicId: null,
    } as any);

    const sortedViz = [...(source.vizualizations ?? [])].sort(
      (a, b) => (a.position ?? 0) - (b.position ?? 0),
    );
    if (sortedViz.length) {
      await this.vizualizationModel.bulkCreate(
        sortedViz.map((viz, idx) => ({
          vizualizationName: viz.vizualizationName,
          chartType: viz.chartType,
          query: viz.query,
          chartOption: viz.chartOption,
          position: viz.position ?? idx,
          dashboardId: copy.dashboardId,
        })) as any,
      );
    }

    return this.viewDashboard(copy.dashboardId);
  }

  async shareDashboard(dashboardId: string) {
    const dashboard = await this.findDashboard({ dashboardId });
    const publicId = dashboard.publicId || uuidToSlug(dashboardId);
    if (!dashboard.publicId) {
      await dashboard.update({ publicId });
    }
    return { dashboardId, publicId };
  }

  async publicDashboard(publicId: string) {
    const decodedUuid = slugToUuid(publicId);
    const dashboard = await this.findDashboard(
      decodedUuid ? { dashboardId: decodedUuid } : { publicId },
      true,
    );
    return this.serializeDashboard(dashboard);
  }

  private async findDashboard(
    where: { dashboardId?: string; publicId?: string },
    includeViz = false,
  ): Promise<Dashboard> {
    const dashboard = await this.dashboardModel.findOne({
      where,
      include: includeViz ? [Vizualization] : undefined,
    });
    if (!dashboard) {
      throw new NotFoundException('Dashboard not found');
    }
    return dashboard;
  }

  private serializeDashboard(dashboard: Dashboard) {
    const datasetCfg = this.datasetPoolService.getDatasetConfig(dashboard.datasetId);
    const sortedViz = [...(dashboard.vizualizations ?? [])].sort(
      (a, b) => (a.position ?? 0) - (b.position ?? 0),
    );

    return {
      dashboardId: dashboard.dashboardId,
      dashboardName: dashboard.dashboardName,
      datasetId: dashboard.datasetId,
      datasetKey: datasetCfg?.key ?? String(dashboard.datasetId),
      description: dashboard.description ?? '',
      isFavorite: dashboard.isFavorite,
      publicId: dashboard.publicId ?? null,
      updatedAt:
        dashboard.updated_at ??
        dashboard.updatedAt ??
        new Date().toISOString(),
      vizualizations: sortedViz.map((v) => ({
        vizualizationId: v.vizualizationId,
        dashboardId: v.dashboardId,
        vizualizationName: v.vizualizationName,
        chartType: v.chartType,
        query: v.query,
        chartOption: v.chartOption ?? {},
        position: v.position ?? 0,
      })),
    };
  }
}
