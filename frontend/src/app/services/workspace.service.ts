import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { firstValueFrom, forkJoin } from 'rxjs';
import {
  ChartConfig,
  ChartSeries,
  ChartType,
  DashboardItem,
  TimeGrain,
  TimeRange,
} from '../models/sequelview.models';
import {
  ApiService,
  BackendDashboardDto,
  BackendVizualizationDto,
} from './api.service';
import { SqlEngineService } from './sql-engine.service';

@Injectable({ providedIn: 'root' })
export class WorkspaceService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly api = inject(ApiService);
  private readonly sqlEngine = inject(SqlEngineService);

  readonly loading = signal<boolean>(false);
  readonly error = signal<string | null>(null);
  readonly dashboards = signal<DashboardItem[]>([]);
  readonly extraLibraryCharts = signal<ChartConfig[]>([]);

  readonly savedChartsLibrary = computed(() => {
    const seen = new Set<string>();
    const combined: ChartConfig[] = [];
    for (const c of [...this.extraLibraryCharts(), ...this.dashboards().flatMap((d) => d.charts)]) {
      if (!seen.has(c.id)) {
        seen.add(c.id);
        combined.push(c);
      }
    }
    return combined;
  });

  readonly availableDatasets = computed(() => this.sqlEngine.activeDatasets());

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      void this.syncWithBackend();
    }
  }

  async syncWithBackend(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const { datasets, dashboards } = await firstValueFrom(
        forkJoin({
          datasets: this.api.listDatasets(),
          dashboards: this.api.listDashboards(),
        }),
      );
      this.sqlEngine.setBackendDatasets(datasets);
      this.dashboards.set(dashboards.map((d) => this.mapDashboard(d)));
    } catch (err) {
      this.sqlEngine.markOffline();
      this.error.set(
        err instanceof Error
          ? `Failed to connect to backend: ${err.message}`
          : 'Failed to connect to backend API. Ensure NestJS and PostgreSQL are running.',
      );
    } finally {
      this.loading.set(false);
    }
  }

  getDashboard(id: string): DashboardItem | null {
    return this.dashboards().find((d) => d.id === id) ?? null;
  }

  async ensureDashboardLoaded(id: string): Promise<DashboardItem | null> {
    if (!id) return null;
    try {
      const mapped = this.mapDashboard(await firstValueFrom(this.api.getDashboard(id)));
      this.upsertLocalDashboard(mapped);
      this.error.set(null);
      return mapped;
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'Could not load dashboard from backend.');
      return this.getDashboard(id);
    }
  }

  async loadPublicDashboardAsync(publicId: string): Promise<DashboardItem | null> {
    if (!publicId) return null;
    try {
      const mapped = this.mapDashboard(await firstValueFrom(this.api.getPublicDashboard(publicId)));
      this.upsertLocalDashboard(mapped);
      this.error.set(null);
      return mapped;
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'Shared dashboard could not be loaded.');
      return null;
    }
  }

  async createDashboardAsync(name: string, datasetIdOrKey: string): Promise<DashboardItem> {
    const ds = this.sqlEngine.getDataset(datasetIdOrKey);
    const createdDto = await firstValueFrom(
      this.api.createDashboard({
        dashboardName: name.trim(),
        datasetName: ds?.id ?? datasetIdOrKey,
        datasetId: ds?.numericId,
      }),
    );
    const mapped = this.mapDashboard(createdDto);
    this.dashboards.update((list) => [mapped, ...list]);
    return mapped;
  }

  async toggleFavorite(dashboardId: string): Promise<void> {
    const current = this.getDashboard(dashboardId);
    if (!current) return;
    const isFavorite = !current.isFavorite;
    this.patchDashboard(dashboardId, () => ({ isFavorite }));
    await firstValueFrom(this.api.updateDashboard(dashboardId, { isFavorite }));
  }

  async shareDashboardAsync(dashboardId: string): Promise<string> {
    const res = await firstValueFrom(this.api.shareDashboard(dashboardId));
    this.patchDashboard(dashboardId, () => ({ shareToken: res.publicId }));
    return res.publicId;
  }

  async cloneDashboardAsync(dashboardId: string): Promise<DashboardItem> {
    const mapped = this.mapDashboard(await firstValueFrom(this.api.cloneDashboard(dashboardId)));
    this.dashboards.update((list) => [mapped, ...list]);
    return mapped;
  }

  async deleteDashboardAsync(dashboardId: string): Promise<void> {
    await firstValueFrom(this.api.deleteDashboard(dashboardId));
    this.dashboards.update((list) => list.filter((d) => d.id !== dashboardId));
  }

  async saveChartToDashboardAsync(dashboardId: string, chart: ChartConfig): Promise<ChartConfig> {
    const payload = this.toBackendVizPayload(chart);
    const dto = chart.persisted
      ? await firstValueFrom(this.api.updateVizualization(dashboardId, chart.id, payload))
      : await firstValueFrom(this.api.createVizualization(dashboardId, payload));

    const saved = this.mapVizualization(dto, chart.datasetId);
    this.patchDashboard(dashboardId, (d) => {
      const idx = d.charts.findIndex((c) => c.id === saved.id);
      const charts = idx >= 0 ? d.charts.map((c, i) => (i === idx ? saved : c)) : [...d.charts, saved];
      return { updatedAt: 'Updated just now', charts };
    });
    return saved;
  }

  async addChartToDashboard(dashboardId: string, template: ChartConfig): Promise<void> {
    const target = this.getDashboard(dashboardId);
    await this.saveChartToDashboardAsync(dashboardId, {
      ...template,
      id: `chart-${Date.now()}`,
      persisted: false,
      datasetId: target?.datasetId || template.datasetId,
    });
  }

  async removeChartFromDashboard(dashboardId: string, chartId: string): Promise<void> {
    const existing = this.getDashboard(dashboardId)?.charts.find((c) => c.id === chartId);
    this.patchDashboard(dashboardId, (d) => ({
      updatedAt: 'Updated just now',
      charts: d.charts.filter((c) => c.id !== chartId),
    }));
    if (existing?.persisted) {
      await firstValueFrom(this.api.deleteVizualization(dashboardId, chartId));
    }
  }

  async moveChart(dashboardId: string, chartId: string, direction: -1 | 1): Promise<void> {
    let newOrder: string[] = [];
    this.patchDashboard(dashboardId, (d) => {
      const idx = d.charts.findIndex((c) => c.id === chartId);
      const targetIdx = idx + direction;
      if (idx < 0 || targetIdx < 0 || targetIdx >= d.charts.length) return {};
      const charts = [...d.charts];
      const [item] = charts.splice(idx, 1);
      charts.splice(targetIdx, 0, item);
      newOrder = charts.map((c) => c.id);
      return { charts };
    });
    if (newOrder.length > 0) {
      await firstValueFrom(this.api.updateDashboard(dashboardId, { chartOrder: newOrder }));
    }
  }

  async resizeChart(dashboardId: string, chartId: string, colSpan: 4 | 6 | 8 | 12): Promise<void> {
    let updatedChart: ChartConfig | undefined;
    this.patchDashboard(dashboardId, (d) => ({
      charts: d.charts.map((c) => {
        if (c.id !== chartId) return c;
        updatedChart = { ...c, colSpan };
        return updatedChart;
      }),
    }));
    if (updatedChart?.persisted) {
      await firstValueFrom(
        this.api.updateVizualization(dashboardId, chartId, {
          chartOption: this.toBackendVizPayload(updatedChart).chartOption,
        }),
      );
    }
  }

  saveChartToLibrary(chart: ChartConfig): void {
    this.extraLibraryCharts.update((lib) => {
      const idx = lib.findIndex((c) => c.id === chart.id);
      return idx >= 0 ? lib.map((c, i) => (i === idx ? chart : c)) : [chart, ...lib];
    });
  }

  private patchDashboard(id: string, patchFn: (d: DashboardItem) => Partial<DashboardItem>): void {
    this.dashboards.update((list) =>
      list.map((d) => (d.id === id ? { ...d, ...patchFn(d) } : d)),
    );
  }

  private mapDashboard(dto: BackendDashboardDto): DashboardItem {
    return {
      id: dto.dashboardId,
      title: dto.dashboardName,
      datasetId: dto.datasetKey,
      backendDatasetId: dto.datasetId,
      description: dto.description || '',
      updatedAt: this.formatUpdatedAt(dto.updatedAt),
      isFavorite: Boolean(dto.isFavorite),
      shareToken: dto.publicId || '',
      charts: (dto.vizualizations ?? []).map((v) => this.mapVizualization(v, dto.datasetKey)),
    };
  }

  private mapVizualization(v: BackendVizualizationDto, datasetKey: string): ChartConfig {
    const chartOptions = { ...(v.chartOption ?? {}) };
    delete chartOptions['metric'];
    delete chartOptions['yColumns'];
    const opt = chartOptions as Partial<ChartConfig>;
    const rawSpan = Number(opt.colSpan);
    const colSpan: 4 | 6 | 8 | 12 =
      rawSpan === 4 || rawSpan === 6 || rawSpan === 8 || rawSpan === 12 ? rawSpan : 8;

    return {
      ...(opt as ChartConfig),
      id: v.vizualizationId,
      persisted: true,
      title: v.vizualizationName,
      subtitle: typeof opt.subtitle === 'string' ? opt.subtitle : datasetKey,
      chartType: (v.chartType as ChartType) || 'column',
      colSpan,
      datasetId: typeof opt.datasetId === 'string' ? opt.datasetId : datasetKey,
      tableName: typeof opt.tableName === 'string' ? opt.tableName : '',
      timeColumn: typeof opt.timeColumn === 'string' ? opt.timeColumn : '',
      timeGrain: (opt.timeGrain as TimeGrain) || 'day',
      timeRange: (opt.timeRange as TimeRange) || 'Last 14 days',
      yColumn: typeof opt.yColumn === 'string' ? opt.yColumn : '',
      groupBy: typeof opt.groupBy === 'string' ? opt.groupBy : '',
      showLegend: typeof opt.showLegend === 'boolean' ? opt.showLegend : true,
      stacked: typeof opt.stacked === 'boolean' ? opt.stacked : false,
      sqlQuery: v.query || '',
      yAxisFormat: opt.yAxisFormat ?? 'count',
      categories: Array.isArray(opt.categories) ? (opt.categories as string[]) : [],
      series: Array.isArray(opt.series) ? (opt.series as ChartSeries[]) : [],
    };
  }

  private toBackendVizPayload(chart: ChartConfig) {
    const { id: _id, persisted: _persisted, title, chartType, sqlQuery, ...chartOption } = chart;
    return {
      vizualizationName: title,
      chartType,
      query: sqlQuery,
      chartOption: chartOption as Record<string, unknown>,
    };
  }

  private upsertLocalDashboard(item: DashboardItem): void {
    this.dashboards.update((list) =>
      list.some((d) => d.id === item.id)
        ? list.map((d) => (d.id === item.id ? item : d))
        : [item, ...list],
    );
  }

  private formatUpdatedAt(raw: string): string {
    if (!raw) return 'Updated just now';
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return raw;
    const diffMin = Math.floor((Date.now() - d.getTime()) / 60000);
    if (diffMin < 1) return 'Updated just now';
    if (diffMin < 60) return `Updated ${diffMin}m ago`;
    const diffHrs = Math.floor(diffMin / 60);
    if (diffHrs < 24) return `Updated ${diffHrs}h ago`;
    return `Updated ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
  }
}
