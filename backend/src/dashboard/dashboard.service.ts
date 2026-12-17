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
    @InjectModel(Dashboard) private DashboardModel: typeof Dashboard,
    @InjectModel(Vizualization) private VizualizationModel: typeof Vizualization,
    private readonly datasetPoolService: DatasetPoolService,
  ) {}

  async listDashboards() {
    const dashboards = await this.DashboardModel.findAll({
      include: [Vizualization],
      order: [['updated_at', 'DESC']],
    });
    return dashboards.map((d) => this.serializeDashboard(d));
  }

  async viewDashboard(dashboardId: string) {
    const dashboard = await this.DashboardModel.findOne({
      where: { dashboardId },
      include: [Vizualization],
    });
    if (!dashboard) {
      throw new NotFoundException('Dashboard not found');
    }
    return this.serializeDashboard(dashboard);
  }

  async createDashboard(createDashboardDto: CreateDashboardDto) {
    const { dashboardName, datasetName, datasetId: rawDatasetId, description, isFavorite } =
      createDashboardDto;

    const resolvedDatasetId = this.datasetPoolService.resolveDatasetId(
      rawDatasetId ?? datasetName ?? '',
    );
    if (!resolvedDatasetId) {
      throw new BadRequestException(
        `Unknown dataset: ${String(rawDatasetId ?? datasetName ?? 'unspecified')}`,
      );
    }

    const datasetCfg = this.datasetPoolService.getDatasetConfig(resolvedDatasetId);
    const created = await this.DashboardModel.create({
      dashboardName: dashboardName.trim(),
      datasetId: resolvedDatasetId,
      description:
        description ??
        `Live analytics workspace connected to ${datasetCfg?.name ?? 'PostgreSQL'}.`,
      publicId: null,
      isFavorite: isFavorite ?? false,
    } as any);

    if (!created) {
      throw new BadRequestException('Dashboard not created');
    }

    return this.viewDashboard(created.dashboardId);
  }

  async updateDashboard(dashboardId: string, dto: UpdateDashboardDto) {
    const dashboard = await this.DashboardModel.findOne({ where: { dashboardId } });
    if (!dashboard) {
      throw new NotFoundException('Dashboard not found');
    }

    await dashboard.update({
      dashboardName: dto.dashboardName ?? dashboard.dashboardName,
      description: dto.description ?? dashboard.description,
      isFavorite: dto.isFavorite ?? dashboard.isFavorite,
      datasetId: dto.datasetId ?? dashboard.datasetId,
    });

    if (dto.chartOrder && dto.chartOrder.length > 0) {
      for (let i = 0; i < dto.chartOrder.length; i++) {
        await this.VizualizationModel.update(
          { position: i },
          { where: { dashboardId, vizualizationId: dto.chartOrder[i] } },
        );
      }
    }

    return this.viewDashboard(dashboardId);
  }

  async deleteDashboard(dashboardId: string) {
    const dashboard = await this.DashboardModel.findOne({ where: { dashboardId } });
    if (!dashboard) {
      throw new NotFoundException('Dashboard not found');
    }
    await this.VizualizationModel.destroy({ where: { dashboardId } });
    await dashboard.destroy();
    return { deleted: true, dashboardId };
  }

  async cloneDashboard(cloneDashboardDto: CloneDashboardDto) {
    const { dashboardId } = cloneDashboardDto;
    const dashboardToClone = await this.DashboardModel.findOne({
      where: { dashboardId },
    });

    if (!dashboardToClone) {
      throw new NotFoundException('Dashboard not found');
    }

    const vizualizationsToClone = await this.VizualizationModel.findAll({
      where: { dashboardId },
      order: [
        ['position', 'ASC'],
        ['created_at', 'ASC'],
      ],
    });

    const newDashboard = await this.DashboardModel.create({
      dashboardName: `${dashboardToClone.dashboardName} (Copy)`,
      datasetId: dashboardToClone.datasetId,
      description: dashboardToClone.description,
      isFavorite: false,
      userId: dashboardToClone.userId,
      publicId: null,
    } as any);

    for (let i = 0; i < vizualizationsToClone.length; i++) {
      const viz = vizualizationsToClone[i];
      await this.VizualizationModel.create({
        vizualizationName: viz.vizualizationName,
        chartType: viz.chartType,
        query: viz.query,
        chartOption: viz.chartOption,
        position: viz.position ?? i,
        dashboardId: newDashboard.dashboardId,
      } as any);
    }

    return this.viewDashboard(newDashboard.dashboardId);
  }

  async shareDashboard(dashboardId: string) {
    const dashboard = await this.DashboardModel.findOne({ where: { dashboardId } });
    if (!dashboard) {
      throw new NotFoundException('Dashboard not found');
    }

    const publicId = dashboard.publicId || uuidToSlug(dashboardId);
    await dashboard.update({ publicId });
    return { dashboardId, publicId };
  }

  async publicDashboard(publicId: string) {
    const decodedUuid = slugToUuid(publicId);
    const whereClause = decodedUuid ? { dashboardId: decodedUuid } : { publicId };

    const dashboard = await this.DashboardModel.findOne({
      where: whereClause,
      include: [Vizualization],
    });

    if (!dashboard) {
      throw new NotFoundException('Dashboard not found');
    }

    return this.serializeDashboard(dashboard);
  }

  private serializeDashboard(dashboard: Dashboard) {
    const datasetCfg = this.datasetPoolService.getDatasetConfig(dashboard.datasetId);
    const rawViz = dashboard.vizualizations ?? [];
    const sortedViz = [...rawViz].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));

    return {
      dashboardId: dashboard.dashboardId,
      dashboardName: dashboard.dashboardName,
      datasetId: dashboard.datasetId,
      datasetKey: datasetCfg?.key ?? String(dashboard.datasetId),
      description: dashboard.description ?? '',
      isFavorite: Boolean(dashboard.isFavorite),
      publicId: dashboard.publicId ?? null,
      updatedAt:
        (dashboard as unknown as Record<string, unknown>)['updated_at'] ??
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
