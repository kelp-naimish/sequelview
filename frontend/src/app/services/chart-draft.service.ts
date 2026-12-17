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
    if (this.activeKey() === key && current) {
      return current;
    }

    const dashboard = this.workspace.getDashboard(dashboardId);
    const datasetId = dashboard?.datasetId ?? '';
    const dataset = this.sqlEngine.getDataset(datasetId);

    if (chartId && dashboard) {
      const existing = dashboard.charts.find((c) => c.id === chartId);
      if (existing) {
        const clone: ChartConfig = {
          ...existing,
          chartType: existing.chartType === 'progress' ? 'column' : existing.chartType,
          xColumn: existing.xColumn ?? existing.timeColumn,
          yColumns: existing.yColumns
            ? existing.yColumns.map((y) => ({ ...y }))
            : [this.sqlEngine.parseMetricToSpec(existing.metric)],
          categories: existing.categories ? [...existing.categories] : undefined,
          yCategories: existing.yCategories ? [...existing.yCategories] : undefined,
          rawValues: existing.rawValues ? [...existing.rawValues] : undefined,
          outliers: existing.outliers
            ? existing.outliers.map((o) => [...o] as [number, number])
            : undefined,
          series: existing.series
            ? existing.series.map((s) => ({ ...s, data: [...s.data] }))
            : undefined,
        };
        this.activeKey.set(key);
        this.draft.set(clone);
        return clone;
      }
    }

    const table = dataset?.tables[0];
    const defaultTimeCol =
      table?.columns.find((c) => c.kind === 'time')?.name ?? '';
    const defaultGroupCol =
      table?.columns.find((c) => c.kind === 'str')?.name ?? '';
    const defaultMetric = dataset?.metrics[0] ?? 'COUNT(*)';
    const tableName = dataset?.defaultTable || table?.name || '';
    const xCol = defaultTimeCol || defaultGroupCol;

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
      timeColumn: defaultTimeCol,
      timeGrain: 'day',
      timeRange: 'Last 14 days',
      metric: defaultMetric,
      yColumns: [this.sqlEngine.parseMetricToSpec(defaultMetric)],
      groupBy: defaultGroupCol,
      sortDirection: 'asc',
      topN: null,
      rowLimit: 1000,
      showLegend: true,
      legendPosition: 'bottom',
      showDataLabels: false,
      colorPalette: 'cobalt',
      showGridlines: true,
      axisMargin: 12,
      stacked: false,
      barOrientation: 'vertical',
      stackingMode: 'none',
      barBorderRadius: 4,
      lineStyle: 'smooth',
      showMarkers: true,
      lineWidth: 2.5,
      lineDashed: false,
      areaSmooth: true,
      fillOpacity: 0.18,
      pieInnerSize: 48,
      pieLabelFormat: 'name_percent',
      pieStartAngle: 0,
      pieSliceGap: 2,
      scatterDotSize: 5,
      scatterDotShape: 'circle',
      showTrendLine: false,
      histogramBins: 10,
      histogramGap: 0.05,
      showBellCurve: false,
      showOutliers: true,
      whiskerStyle: 'solid',
      treemapLayout: 'squarified',
      treemapColorMode: 'category',
      bubbleMinSize: 10,
      bubbleMaxSize: 56,
      bubbleOpacity: 0.65,
      yAxisFormat: 'count',
      sqlQuery: tableName
        ? this.sqlEngine.buildSqlFromBuilder({
            chartType: 'column',
            tableName,
            xColumn: xCol,
            timeColumn: defaultTimeCol,
            timeGrain: 'day',
            timeRange: 'Last 14 days',
            metric: defaultMetric,
            groupBy: defaultGroupCol,
            sortDirection: 'asc',
            rowLimit: 1000,
            isTimeX: Boolean(defaultTimeCol),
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
