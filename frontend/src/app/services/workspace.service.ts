import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { firstValueFrom, forkJoin } from 'rxjs';
import {
  ChartConfig,
  ChartSeries,
  ChartType,
  DashboardItem,
  ProgressItem,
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

  readonly backendStatus = signal<'connecting' | 'connected' | 'error'>('connecting');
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
    } else {
      this.backendStatus.set('connecting');
    }
  }

  async syncWithBackend(): Promise<void> {
    this.backendStatus.set('connecting');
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
      this.backendStatus.set('connected');
      this.dashboards.set(dashboards.map((d) => this.mapBackendDashboard(d)));
    } catch (err) {
      this.sqlEngine.markOffline();
      this.backendStatus.set('error');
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
      const dto = await firstValueFrom(this.api.getDashboard(id));
      const mapped = this.mapBackendDashboard(dto);
      this.upsertLocalDashboard(mapped);
      this.backendStatus.set('connected');
      this.error.set(null);
      return mapped;
    } catch (err) {
      this.error.set(
        err instanceof Error ? err.message : 'Could not load dashboard from backend.',
      );
      return this.getDashboard(id);
    }
  }

  async loadPublicDashboardAsync(publicId: string): Promise<DashboardItem | null> {
    if (!publicId) return null;
    try {
      const dto = await firstValueFrom(this.api.getPublicDashboard(publicId));
      const mapped = this.mapBackendDashboard(dto);
      this.upsertLocalDashboard(mapped);
      this.backendStatus.set('connected');
      this.error.set(null);
      return mapped;
    } catch (err) {
      this.error.set(
        err instanceof Error ? err.message : 'Shared dashboard could not be loaded.',
      );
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
    const mapped = this.mapBackendDashboard(createdDto);
    this.dashboards.update((list) => [mapped, ...list]);
    return mapped;
  }

  async toggleFavorite(dashboardId: string): Promise<void> {
    const current = this.getDashboard(dashboardId);
    if (!current) return;
    const nextFav = !current.isFavorite;
    this.dashboards.update((list) =>
      list.map((d) => (d.id === dashboardId ? { ...d, isFavorite: nextFav } : d)),
    );
    await firstValueFrom(
      this.api.updateDashboard(dashboardId, { isFavorite: nextFav }),
    );
  }

  async shareDashboardAsync(dashboardId: string): Promise<string> {
    const res = await firstValueFrom(this.api.shareDashboard(dashboardId));
    this.dashboards.update((list) =>
      list.map((d) => (d.id === dashboardId ? { ...d, shareToken: res.publicId } : d)),
    );
    return res.publicId;
  }

  async cloneDashboardAsync(dashboardId: string): Promise<DashboardItem> {
    const clonedDto = await firstValueFrom(this.api.cloneDashboard(dashboardId));
    const mapped = this.mapBackendDashboard(clonedDto);
    this.dashboards.update((list) => [mapped, ...list]);
    return mapped;
  }

  async deleteDashboardAsync(dashboardId: string): Promise<void> {
    await firstValueFrom(this.api.deleteDashboard(dashboardId));
    this.dashboards.update((list) => list.filter((d) => d.id !== dashboardId));
  }

  async saveChartToDashboardAsync(
    dashboardId: string,
    chart: ChartConfig,
  ): Promise<ChartConfig> {
    const payload = this.toBackendVizPayload(chart);
    const dto = chart.persisted
      ? await firstValueFrom(this.api.updateVizualization(dashboardId, chart.id, payload))
      : await firstValueFrom(this.api.createVizualization(dashboardId, payload));

    const savedChart = this.mapBackendVizualization(dto, chart.datasetId);
    this.saveChartLocally(dashboardId, savedChart);
    return savedChart;
  }

  async addChartToDashboard(dashboardId: string, template: ChartConfig): Promise<void> {
    const targetDashboard = this.getDashboard(dashboardId);
    const copy: ChartConfig = {
      ...template,
      id: `chart-${Date.now()}`,
      persisted: false,
      datasetId: targetDashboard?.datasetId || template.datasetId,
    };
    await this.saveChartToDashboardAsync(dashboardId, copy);
  }

  async removeChartFromDashboard(dashboardId: string, chartId: string): Promise<void> {
    const existing = this.getDashboard(dashboardId)?.charts.find((c) => c.id === chartId);
    this.dashboards.update((list) =>
      list.map((d) => {
        if (d.id !== dashboardId) return d;
        return {
          ...d,
          updatedAt: 'Updated just now',
          charts: d.charts.filter((c) => c.id !== chartId),
        };
      }),
    );

    if (existing?.persisted) {
      await firstValueFrom(this.api.deleteVizualization(dashboardId, chartId));
    }
  }

  async moveChart(dashboardId: string, chartId: string, direction: -1 | 1): Promise<void> {
    let newOrder: string[] = [];
    this.dashboards.update((list) =>
      list.map((d) => {
        if (d.id !== dashboardId) return d;
        const idx = d.charts.findIndex((c) => c.id === chartId);
        if (idx < 0) return d;
        const targetIdx = idx + direction;
        if (targetIdx < 0 || targetIdx >= d.charts.length) return d;
        const nextCharts = [...d.charts];
        const [item] = nextCharts.splice(idx, 1);
        nextCharts.splice(targetIdx, 0, item);
        newOrder = nextCharts.map((c) => c.id);
        return { ...d, charts: nextCharts };
      }),
    );

    if (newOrder.length > 0) {
      await firstValueFrom(this.api.updateDashboard(dashboardId, { chartOrder: newOrder }));
    }
  }

  async resizeChart(
    dashboardId: string,
    chartId: string,
    colSpan: 4 | 6 | 8 | 12,
  ): Promise<void> {
    let updatedChart: ChartConfig | undefined;
    this.dashboards.update((list) =>
      list.map((d) => {
        if (d.id !== dashboardId) return d;
        return {
          ...d,
          charts: d.charts.map((c) => {
            if (c.id !== chartId) return c;
            updatedChart = { ...c, colSpan };
            return updatedChart;
          }),
        };
      }),
    );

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
      if (idx >= 0) {
        return lib.map((c, i) => (i === idx ? chart : c));
      }
      return [chart, ...lib];
    });
  }

  async markDashboardRefreshedAsync(dashboardId: string): Promise<void> {
    const refreshed = await this.ensureDashboardLoaded(dashboardId);
    if (!refreshed) return;

    const updatedCharts = await Promise.all(
      refreshed.charts.map(async (chart) => {
        if (chart.chartType === 'progress' || !chart.sqlQuery) return chart;
        const derived = await this.sqlEngine.deriveChartSeriesFromConfigAsync(chart);
        return {
          ...chart,
          categories: derived.categories,
          yCategories: derived.yCategories,
          rawValues: derived.rawValues,
          outliers: derived.outliers,
          series: derived.series,
        };
      }),
    );

    this.upsertLocalDashboard({
      ...refreshed,
      updatedAt: 'Updated just now',
      charts: updatedCharts,
    });
  }

  private saveChartLocally(dashboardId: string, chart: ChartConfig): void {
    this.dashboards.update((list) =>
      list.map((d) => {
        if (d.id !== dashboardId) return d;
        const existingIdx = d.charts.findIndex((c) => c.id === chart.id);
        const nextCharts =
          existingIdx >= 0
            ? d.charts.map((c, idx) => (idx === existingIdx ? chart : c))
            : [...d.charts, chart];
        return {
          ...d,
          updatedAt: 'Updated just now',
          charts: nextCharts,
        };
      }),
    );
  }

  private mapBackendDashboard(dto: BackendDashboardDto): DashboardItem {
    const charts = (dto.vizualizations ?? []).map((v) =>
      this.mapBackendVizualization(v, dto.datasetKey),
    );
    return {
      id: dto.dashboardId,
      title: dto.dashboardName,
      datasetId: dto.datasetKey,
      backendDatasetId: dto.datasetId,
      description: dto.description || '',
      updatedAt: this.formatUpdatedAt(dto.updatedAt),
      isFavorite: Boolean(dto.isFavorite),
      shareToken: dto.publicId || '',
      charts,
    };
  }

  private mapBackendVizualization(
    v: BackendVizualizationDto,
    datasetKey: string,
  ): ChartConfig {
    const opt = (v.chartOption ?? {}) as Partial<ChartConfig>;
    const rawSpan = Number(opt.colSpan);
    const colSpan: 4 | 6 | 8 | 12 =
      rawSpan === 4 || rawSpan === 6 || rawSpan === 8 || rawSpan === 12 ? rawSpan : 8;

    return {
      ...(opt as ChartConfig),
      id: v.vizualizationId,
      persisted: true,
      title: v.vizualizationName,
      subtitle: typeof opt.subtitle === 'string' ? opt.subtitle : `${datasetKey}`,
      chartType: (v.chartType as ChartType) || 'column',
      colSpan,
      datasetId: typeof opt.datasetId === 'string' ? opt.datasetId : datasetKey,
      tableName: typeof opt.tableName === 'string' ? opt.tableName : '',
      timeColumn: typeof opt.timeColumn === 'string' ? opt.timeColumn : '',
      timeGrain: (opt.timeGrain as TimeGrain) || 'day',
      timeRange: (opt.timeRange as TimeRange) || 'Last 14 days',
      metric: typeof opt.metric === 'string' ? opt.metric : 'COUNT(*)',
      groupBy: typeof opt.groupBy === 'string' ? opt.groupBy : '',
      rowLimit: typeof opt.rowLimit === 'number' ? opt.rowLimit : 1000,
      showLegend: typeof opt.showLegend === 'boolean' ? opt.showLegend : true,
      stacked: typeof opt.stacked === 'boolean' ? opt.stacked : false,
      sqlQuery: v.query || '',
      footerLeft: typeof opt.footerLeft === 'string' ? opt.footerLeft : undefined,
      footerRight: typeof opt.footerRight === 'string' ? opt.footerRight : undefined,
      yAxisFormat: opt.yAxisFormat ?? 'count',
      progressItems: Array.isArray(opt.progressItems)
        ? (opt.progressItems as ProgressItem[])
        : undefined,
      categories: Array.isArray(opt.categories) ? (opt.categories as string[]) : [],
      series: Array.isArray(opt.series) ? (opt.series as ChartSeries[]) : [],
    };
  }

  private toBackendVizPayload(chart: ChartConfig) {
    const { id: _id, persisted: _persisted, title, chartType, sqlQuery, ...chartOption } =
      chart;
    return {
      vizualizationName: title,
      chartType,
      query: sqlQuery,
      chartOption: chartOption as Record<string, unknown>,
    };
  }

  private upsertLocalDashboard(item: DashboardItem): void {
    this.dashboards.update((list) => {
      const idx = list.findIndex((d) => d.id === item.id);
      if (idx >= 0) {
        return list.map((d, i) => (i === idx ? item : d));
      }
      return [item, ...list];
    });
  }

  private formatUpdatedAt(raw: string): string {
    if (!raw) return 'Updated just now';
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return raw;
    const diffMs = Date.now() - d.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return 'Updated just now';
    if (diffMin < 60) return `Updated ${diffMin}m ago`;
    const diffHrs = Math.floor(diffMin / 60);
    if (diffHrs < 24) return `Updated ${diffHrs}h ago`;
    return `Updated ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
  }
}
