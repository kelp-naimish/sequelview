import { Injectable, inject, signal } from '@angular/core';
import { ChartConfig } from '../models/sequelview.models';
import { WorkspaceService } from './workspace.service';
import { SqlEngineService } from './sql-engine.service';

@Injectable({ providedIn: 'root' })
export class ChartDraftService {
  private readonly workspace = inject(WorkspaceService);
  private readonly sqlEngine = inject(SqlEngineService);

  private readonly activeKey = signal<string | null>(null);
  readonly draft = signal<ChartConfig | null>(null);

  loadForRoute(dashboardId: string, chartId: string | null): ChartConfig {
    const key = `${dashboardId || 'default'}::${chartId ?? 'new'}`;
    const current = this.draft();
    if (this.activeKey() === key && current) return current;

    const dashboard = this.workspace.getDashboard(dashboardId);
    const existing = chartId ? dashboard?.charts.find((c) => c.id === chartId) : undefined;
    if (existing) {
      const clone: ChartConfig = {
        ...existing,
        xColumn: existing.xColumn ?? existing.timeColumn,
        yColumns: existing.yColumns
          ? existing.yColumns.map((y) => ({ ...y }))
          : [this.sqlEngine.parseMetricToSpec(existing.metric)],
        categories: existing.categories ? [...existing.categories] : undefined,
        yCategories: existing.yCategories ? [...existing.yCategories] : undefined,
        rawValues: existing.rawValues ? [...existing.rawValues] : undefined,
        outliers: existing.outliers?.map((o) => [...o] as [number, number]),
        series: existing.series?.map((s) => ({ ...s, data: [...s.data] })),
      };
      this.activeKey.set(key);
      this.draft.set(clone);
      return clone;
    }

    const datasetId = dashboard?.datasetId ?? '';
    const dataset = this.sqlEngine.getDataset(datasetId);
    const table = dataset?.tables[0];
    const timeCol = table?.columns.find((c) => c.kind === 'time')?.name ?? '';
    const groupCol = table?.columns.find((c) => c.kind === 'str')?.name ?? '';
    const metric = dataset?.metrics[0] ?? 'COUNT(*)';
    const tableName = dataset?.defaultTable || table?.name || '';
    const xCol = timeCol || groupCol;

    const fresh: ChartConfig = {
      id: `chart-${Date.now()}`,
      persisted: false,
      title: 'Untitled Chart',
      subtitle: tableName ? `${tableName} · ${dataset?.id ?? ''}` : '',
      chartType: 'column',
      colSpan: 8,
      datasetId: dataset?.id ?? datasetId,
      tableName,
      xColumn: xCol,
      timeColumn: timeCol,
      timeGrain: 'day',
      timeRange: 'Last 14 days',
      metric,
      yColumns: [this.sqlEngine.parseMetricToSpec(metric)],
      groupBy: groupCol,
      sortDirection: 'asc',
      showLegend: true,
      legendPosition: 'bottom',
      showDataLabels: false,
      colorPalette: 'cobalt',
      showGridlines: true,
      stacked: false,
      yAxisFormat: 'count',
      sqlQuery: tableName
        ? this.sqlEngine.buildSqlFromBuilder({
            chartType: 'column',
            tableName,
            xColumn: xCol,
            timeColumn: timeCol,
            timeGrain: 'day',
            timeRange: 'Last 14 days',
            metric,
            groupBy: groupCol,
            sortDirection: 'asc',
            isTimeX: Boolean(timeCol),
          })
        : '',
    };

    this.activeKey.set(key);
    this.draft.set(fresh);
    return fresh;
  }

  updateDraft(next: ChartConfig): void {
    this.draft.set(next);
  }

  clear(): void {
    this.activeKey.set(null);
    this.draft.set(null);
  }
}
