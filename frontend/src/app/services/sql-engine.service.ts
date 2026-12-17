import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  AggregationFn,
  ChartConfig,
  ChartDataPoint,
  ChartSeries,
  ChartType,
  DatasetDefinition,
  MetricColumnSpec,
  SqlCellValue,
  SqlQueryResult,
  TimeGrain,
  TimeRange,
} from '../models/sequelview.models';
import { ApiService, BackendDatasetSummary } from './api.service';

export interface DerivedChartData {
  categories: string[];
  yCategories?: string[];
  rawValues?: number[];
  outliers?: [number, number][];
  series: ChartSeries[];
  sqlResult: SqlQueryResult;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

@Injectable({ providedIn: 'root' })
export class SqlEngineService {
  private readonly api = inject(ApiService);

  readonly backendDatasets = signal<DatasetDefinition[]>([]);
  readonly backendConnected = signal<boolean>(false);
  readonly activeDatasets = computed(() => this.backendDatasets());

  setBackendDatasets(summaries: BackendDatasetSummary[]): void {
    this.backendConnected.set(true);
    const prevByKey = new Map(this.backendDatasets().map((d) => [d.id, d]));
    this.backendDatasets.set(
      summaries.map((s) => {
        const prev = prevByKey.get(s.key);
        return {
          id: s.key,
          numericId: s.id,
          label: s.label || `${s.name} (${s.engine})`,
          engine: s.engine || 'PostgreSQL',
          defaultTable: prev?.defaultTable ?? '',
          tables: prev?.tables ?? [],
          metrics: prev?.metrics ?? ['COUNT(*)'],
          schemaLoaded: prev?.schemaLoaded ?? false,
        };
      }),
    );
  }

  markOffline(): void {
    this.backendConnected.set(false);
  }

  getDataset(datasetId: string): DatasetDefinition | null {
    const active = this.activeDatasets();
    return (
      active.find(
        (d) =>
          d.id === datasetId ||
          (d.numericId !== undefined && String(d.numericId) === datasetId),
      ) ??
      active[0] ??
      null
    );
  }

  async ensureDatasetSchema(datasetId: string): Promise<DatasetDefinition | null> {
    const current = this.getDataset(datasetId);
    if (!current || !this.backendConnected() || !current.numericId || current.schemaLoaded) {
      return current;
    }

    try {
      const schema = await firstValueFrom(this.api.getDatasetSchema(current.numericId));
      const updated: DatasetDefinition = {
        ...current,
        defaultTable: schema.tables[0]?.name ?? '',
        tables: schema.tables,
        metrics: schema.metrics.length > 0 ? schema.metrics : ['COUNT(*)'],
        schemaLoaded: true,
      };
      this.backendDatasets.update((list) =>
        list.map((d) => (d.id === updated.id ? updated : d)),
      );
      return updated;
    } catch {
      return current;
    }
  }

  async getSampleRowsAsync(
    datasetId: string,
    tableName: string,
    limit = 12,
  ): Promise<SqlQueryResult> {
    const ds = this.getDataset(datasetId);
    if (!this.backendConnected() || !ds?.numericId || !tableName) {
      return this.errorResult('Backend dataset unavailable.');
    }
    try {
      return await firstValueFrom(this.api.getSampleRows(ds.numericId, tableName, limit));
    } catch (err) {
      return this.errorResult(
        err instanceof Error ? err.message : `Unable to load sample rows from "${tableName}".`,
      );
    }
  }

  buildSqlFromBuilder(config: {
    chartType?: ChartType;
    tableName: string;
    xColumn?: string;
    timeColumn: string;
    timeGrain: TimeGrain;
    timeRange: TimeRange;
    metric: string;
    yColumns?: MetricColumnSpec[];
    zColumn?: string;
    groupBy: string;
    sortDirection?: 'asc' | 'desc';
    isTimeX?: boolean;
  }): string {
    const table = config.tableName;
    if (!table) return '';

    const chartType = config.chartType ?? 'column';
    const sortDir = (config.sortDirection ?? 'desc').toUpperCase();
    const xCol = config.xColumn || config.timeColumn;
    const yExprs = this.resolveMetricExpressions(config.metric, config.yColumns);
    const numCol = this.extractColumnFromMetric(yExprs[0] ?? config.metric);

    if (chartType === 'scatter' || chartType === 'bubble') {
      const cols =
        chartType === 'bubble'
          ? [xCol || numCol, numCol, config.zColumn || numCol]
          : [xCol || numCol, numCol];
      if (config.groupBy) cols.push(config.groupBy);
      return `SELECT\n  ${cols.filter(Boolean).join(',\n  ')}\nFROM ${table};`;
    }

    if (chartType === 'histogram') {
      return `SELECT\n  ${numCol} AS value\nFROM ${table};`;
    }

    if (chartType === 'boxplot') {
      const catCol = xCol || config.groupBy;
      const cols = catCol ? [`${catCol} AS category`, `${numCol} AS value`] : [`${numCol} AS value`];
      return `SELECT\n  ${cols.join(',\n  ')}\nFROM ${table};`;
    }

    if (chartType === 'heatmap') {
      if (!xCol || !config.groupBy) return `SELECT * FROM ${table};`;
      return `SELECT\n  ${xCol},\n  ${config.groupBy},\n  ${yExprs[0]} AS value\nFROM ${table}\nGROUP BY 1, 2\nORDER BY 1 ${sortDir};`;
    }

    if (chartType === 'treemap') {
      const cols: string[] = [];
      const groups: string[] = [];
      if (xCol) {
        cols.push(xCol);
        groups.push('1');
      }
      if (config.groupBy && config.groupBy !== xCol) {
        cols.push(config.groupBy);
        groups.push(String(groups.length + 1));
      }
      cols.push(`${yExprs[0]} AS value`);
      const groupLine = groups.length ? `\nGROUP BY ${groups.join(', ')}` : '';
      return `SELECT\n  ${cols.join(',\n  ')}\nFROM ${table}${groupLine}\nORDER BY ${groups.length + 1} ${sortDir};`;
    }

    const selectCols: string[] = [];
    const groupCols: string[] = [];
    const isTime =
      Boolean(xCol) &&
      chartType !== 'pie' &&
      (config.isTimeX ?? (xCol === config.timeColumn && Boolean(config.timeColumn)));

    if (xCol) {
      selectCols.push(isTime ? `date_trunc('${config.timeGrain}', ${xCol}) AS period` : xCol);
      groupCols.push('1');
    }
    if (config.groupBy && chartType !== 'pie' && yExprs.length <= 1) {
      selectCols.push(config.groupBy);
      groupCols.push(String(groupCols.length + 1));
    }
    yExprs.forEach((expr, idx) => selectCols.push(`${expr} AS ${this.metricAlias(expr, idx)}`));

    const lines = ['SELECT', `  ${selectCols.join(',\n  ')}`, `FROM ${table}`];
    if (groupCols.length) {
      lines.push(`GROUP BY ${groupCols.join(', ')}`);
      lines.push(`ORDER BY ${chartType === 'pie' ? groupCols.length + 1 : 1} ${sortDir}`);
    }
    return `${lines.join('\n')};`;
  }

  async executeSqlAsync(datasetId: string, sql: string, limit = 1000): Promise<SqlQueryResult> {
    if (!sql.trim()) {
      return this.errorResult('Enter a SELECT query to run against the dataset.');
    }
    const ds = this.getDataset(datasetId);
    if (!this.backendConnected() || !ds?.numericId) {
      return this.errorResult('Backend SQL engine is not connected.');
    }
    try {
      return await firstValueFrom(this.api.runSql(ds.numericId, sql, limit));
    } catch (err) {
      return this.errorResult(err instanceof Error ? err.message : 'Backend SQL query failed');
    }
  }

  async deriveChartSeriesFromConfigAsync(config: ChartConfig): Promise<DerivedChartData> {
    const sqlResult = await this.executeSqlAsync(config.datasetId, config.sqlQuery);
    return this.deriveChartSeriesFromResult(config, sqlResult);
  }

  deriveChartSeriesFromResult(config: ChartConfig, sqlResult: SqlQueryResult): DerivedChartData {
    if (!sqlResult.ok || sqlResult.rows.length === 0) {
      return { categories: [], series: [], sqlResult };
    }

    const cols = sqlResult.columns;
    const rows = sqlResult.rows;
    const first = rows[0];

    switch (config.chartType) {
      case 'histogram': {
        const col = cols.find((c) => this.isNumericValue(first[c])) ?? cols[0];
        const rawValues = rows.map((r) => this.toNumber(r[col])).filter(Number.isFinite);
        return { categories: [], rawValues, series: [{ name: col, data: rawValues }], sqlResult };
      }

      case 'scatter':
        return this.deriveScatter(config, cols, rows, sqlResult);

      case 'bubble':
        return this.deriveBubble(cols, rows, sqlResult);

      case 'boxplot':
        return this.deriveBoxplot(config, cols, rows, first, sqlResult);

      case 'heatmap':
        return this.deriveHeatmap(cols, rows, sqlResult);

      case 'treemap':
        return this.deriveTreemap(cols, rows, first, sqlResult);

      case 'pie':
        return this.derivePie(config, cols, rows, first, sqlResult);

      default:
        return this.deriveCartesian(config, cols, rows, first, sqlResult);
    }
  }

  parseMetricToSpec(metric: string): MetricColumnSpec {
    const m = metric.match(/^(SUM|AVG|COUNT|MIN|MAX)\(\s*([^)]+)\s*\)$/i);
    return m
      ? { agg: m[1].toUpperCase() as AggregationFn, column: m[2].trim() }
      : { agg: 'COUNT', column: '*' };
  }

  private deriveScatter(
    config: ChartConfig,
    cols: string[],
    rows: Record<string, SqlCellValue>[],
    sqlResult: SqlQueryResult,
  ): DerivedChartData {
    const [xCol, yCol = cols[0]] = cols;
    const gCol = cols.length >= 3 ? cols[2] : null;
    const groups = new Map<string, [number, number][]>();

    for (const r of rows) {
      const key = gCol ? String(r[gCol] ?? 'Series') : `${yCol} vs ${xCol}`;
      const list = groups.get(key) ?? [];
      list.push([this.toNumber(r[xCol]), this.toNumber(r[yCol])]);
      groups.set(key, list);
    }

    const series: ChartSeries[] = Array.from(groups.entries())
      .slice(0, 6)
      .map(([name, data]) => ({ name, data }));

    if (config.showTrendLine) {
      const trend = this.computeLinearTrend(Array.from(groups.values()).flat());
      if (trend.length === 2) series.push({ name: 'Trend line', type: 'line', data: trend });
    }
    return { categories: [], series, sqlResult };
  }

  private deriveBubble(
    cols: string[],
    rows: Record<string, SqlCellValue>[],
    sqlResult: SqlQueryResult,
  ): DerivedChartData {
    const [xCol, yCol = cols[0], zCol = yCol] = cols;
    const gCol = cols.length >= 4 ? cols[3] : null;
    const groups = new Map<string, ChartDataPoint[]>();

    for (const r of rows) {
      const key = gCol ? String(r[gCol] ?? 'Series') : `${yCol} / ${zCol}`;
      const list = groups.get(key) ?? [];
      list.push({
        x: this.toNumber(r[xCol]),
        y: this.toNumber(r[yCol]),
        z: Math.max(0.01, Math.abs(this.toNumber(r[zCol]))),
        name: gCol ? String(r[gCol] ?? '') : undefined,
      });
      groups.set(key, list);
    }

    const series: ChartSeries[] = Array.from(groups.entries())
      .slice(0, 6)
      .map(([name, data]) => ({ name, data }));
    return { categories: [], series, sqlResult };
  }

  private deriveBoxplot(
    config: ChartConfig,
    cols: string[],
    rows: Record<string, SqlCellValue>[],
    first: Record<string, SqlCellValue>,
    sqlResult: SqlQueryResult,
  ): DerivedChartData {
    const catCol = cols[0];
    const valCol =
      cols.find((c, i) => i > 0 && this.isNumericValue(first[c])) ?? cols[cols.length - 1];
    const byCat = new Map<string, number[]>();

    for (const r of rows) {
      const cat = String(r[catCol] ?? 'Group');
      const arr = byCat.get(cat) ?? [];
      arr.push(this.toNumber(r[valCol]));
      byCat.set(cat, arr);
    }

    const categories = Array.from(byCat.keys());
    if (config.sortDirection) {
      categories.sort((a, b) =>
        config.sortDirection === 'desc' ? b.localeCompare(a) : a.localeCompare(b),
      );
    }

    const boxes: [number, number, number, number, number][] = [];
    const outliers: [number, number][] = [];
    categories.forEach((cat, idx) => {
      const stats = this.computeBoxStats([...(byCat.get(cat) ?? [])].sort((a, b) => a - b));
      boxes.push(stats.box);
      stats.outliers.forEach((o) => outliers.push([idx, o]));
    });

    return { categories, outliers, series: [{ name: valCol, data: boxes }], sqlResult };
  }

  private deriveHeatmap(
    cols: string[],
    rows: Record<string, SqlCellValue>[],
    sqlResult: SqlQueryResult,
  ): DerivedChartData {
    const [xCol, yCol = cols[0], valCol = cols[cols.length - 1]] = cols;
    const xCats = Array.from(
      new Set(rows.map((r) => this.formatCategoryLabel(String(r[xCol] ?? '')))),
    ).slice(0, 18);
    const yCats = Array.from(new Set(rows.map((r) => String(r[yCol] ?? '')))).slice(0, 14);

    const points: [number, number, number][] = [];
    for (const r of rows) {
      const xi = xCats.indexOf(this.formatCategoryLabel(String(r[xCol] ?? '')));
      const yi = yCats.indexOf(String(r[yCol] ?? ''));
      if (xi >= 0 && yi >= 0) points.push([xi, yi, this.toNumber(r[valCol])]);
    }
    return {
      categories: xCats,
      yCategories: yCats,
      series: [{ name: valCol, data: points }],
      sqlResult,
    };
  }

  private deriveTreemap(
    cols: string[],
    rows: Record<string, SqlCellValue>[],
    first: Record<string, SqlCellValue>,
    sqlResult: SqlQueryResult,
  ): DerivedChartData {
    const catCol = cols[0];
    const subCol = cols.length >= 3 && !this.isNumericValue(first[cols[1]]) ? cols[1] : null;
    const valCol =
      cols.find((c, i) => i > 0 && this.isNumericValue(first[c])) ?? cols[cols.length - 1];

    const points: ChartDataPoint[] = [];
    if (subCol) {
      const parents = new Set<string>();
      for (const r of rows) {
        const pName = String(r[catCol] ?? 'Group');
        if (!parents.has(pName)) {
          parents.add(pName);
          points.push({ id: `p_${pName}`, name: pName });
        }
        const val = Math.max(0, this.toNumber(r[valCol]));
        points.push({ name: String(r[subCol] ?? ''), parent: `p_${pName}`, value: val, colorValue: val });
      }
    } else {
      const totals = this.sumByColumn(rows, catCol, valCol, 'Item');
      const entries = Array.from(totals.entries()).sort((a, b) => b[1] - a[1]);
      for (const [name, val] of entries) {
        points.push({ name, value: Math.max(0, val), colorValue: val });
      }
    }

    return { categories: [], series: [{ name: valCol, data: points }], sqlResult };
  }

  private derivePie(
    config: ChartConfig,
    cols: string[],
    rows: Record<string, SqlCellValue>[],
    first: Record<string, SqlCellValue>,
    sqlResult: SqlQueryResult,
  ): DerivedChartData {
    const valueCol = cols.find((c) => this.isNumericValue(first[c])) ?? cols[cols.length - 1];
    const labelCol = cols.length >= 3 ? cols[1] : cols[0];
    const totals = this.sumByColumn(rows, labelCol, valueCol, 'Other');
    const entries = Array.from(totals.entries()).sort((a, b) =>
      config.sortDirection === 'asc' ? a[1] - b[1] : b[1] - a[1],
    );

    return {
      categories: entries.map(([k]) => k),
      series: [{ name: config.metric || valueCol, data: entries.map(([, v]) => this.round2(v)) }],
      sqlResult,
    };
  }

  private deriveCartesian(
    config: ChartConfig,
    cols: string[],
    rows: Record<string, SqlCellValue>[],
    first: Record<string, SqlCellValue>,
    sqlResult: SqlQueryResult,
  ): DerivedChartData {
    const xCol = cols[0];
    const numericCols = cols.filter((c, i) => i > 0 && this.isNumericValue(first[c]));
    const groupCol = cols.length >= 3 && !this.isNumericValue(first[cols[1]]) ? cols[1] : null;
    const valueCols = numericCols.length > 0 ? numericCols : [cols[cols.length - 1]];

    if (!groupCol && valueCols.length > 1) {
      const ordered = [...rows];
      if (config.sortDirection) {
        ordered.sort((a, b) =>
          config.sortDirection === 'desc'
            ? String(b[xCol] ?? '').localeCompare(String(a[xCol] ?? ''))
            : String(a[xCol] ?? '').localeCompare(String(b[xCol] ?? '')),
        );
      }
      return {
        categories: ordered.map((r) => this.formatCategoryLabel(String(r[xCol] ?? ''))),
        series: valueCols.map((vc) => ({ name: vc, data: ordered.map((r) => this.toNumber(r[vc])) })),
        sqlResult,
      };
    }

    const valueCol = valueCols[0];
    const catTotals = this.sumByColumn(rows, xCol, valueCol, '');

    if (groupCol) {
      const rawCats = Array.from(catTotals.keys())
        .sort((a, b) => (config.sortDirection === 'desc' ? b.localeCompare(a) : a.localeCompare(b)))
        .slice(-16);

      const groupNames = Array.from(new Set(rows.map((r) => String(r[groupCol] ?? '')))).slice(0, 6);
      const categories = rawCats.map((c) => this.formatCategoryLabel(c));
      const series: ChartSeries[] = groupNames.map((gName) => ({
        name: gName,
        data: rawCats.map((cat) =>
          this.round2(
            rows
              .filter((r) => String(r[xCol]) === cat && String(r[groupCol]) === gName)
              .reduce((acc, r) => acc + this.toNumber(r[valueCol]), 0),
          ),
        ),
      }));
      return { categories, series, sqlResult };
    }

    const entries = Array.from(catTotals.entries())
      .sort((a, b) => (config.sortDirection === 'desc' ? b[0].localeCompare(a[0]) : a[0].localeCompare(b[0])))
      .slice(-16);

    return {
      categories: entries.map(([c]) => this.formatCategoryLabel(c)),
      series: [
        {
          name: this.metricAlias(config.metric || valueCol),
          data: entries.map(([, v]) => this.round2(v)),
        },
      ],
      sqlResult,
    };
  }

  private sumByColumn(
    rows: Record<string, SqlCellValue>[],
    keyCol: string,
    valCol: string,
    fallbackKey: string,
  ): Map<string, number> {
    const totals = new Map<string, number>();
    for (const r of rows) {
      const key = String(r[keyCol] ?? fallbackKey);
      totals.set(key, (totals.get(key) ?? 0) + this.toNumber(r[valCol]));
    }
    return totals;
  }

  private resolveMetricExpressions(primaryMetric: string, yColumns?: MetricColumnSpec[]): string[] {
    if (yColumns && yColumns.length > 0) {
      return yColumns.map((y) =>
        y.agg === 'COUNT' && (!y.column || y.column === '*') ? 'COUNT(*)' : `${y.agg}(${y.column})`,
      );
    }
    return [primaryMetric || 'COUNT(*)'];
  }

  private extractColumnFromMetric(metric: string): string {
    return metric.match(/\(\s*([^)*]+)\s*\)/)?.[1].trim() ?? '';
  }

  private computeLinearTrend(points: [number, number][]): [number, number][] {
    if (points.length < 2) return [];
    let sx = 0, sy = 0, sxy = 0, sxx = 0;
    let minX = Infinity, maxX = -Infinity;
    for (const [x, y] of points) {
      sx += x; sy += y; sxy += x * y; sxx += x * x;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
    }
    const n = points.length;
    const denom = n * sxx - sx * sx;
    if (Math.abs(denom) < 1e-12 || minX === maxX) return [];
    const slope = (n * sxy - sx * sy) / denom;
    const intercept = (sy - slope * sx) / n;
    return [
      [minX, this.round2(slope * minX + intercept)],
      [maxX, this.round2(slope * maxX + intercept)],
    ];
  }

  private computeBoxStats(sorted: number[]): {
    box: [number, number, number, number, number];
    outliers: number[];
  } {
    if (sorted.length === 0) return { box: [0, 0, 0, 0, 0], outliers: [] };
    const q = (p: number) => {
      const pos = (sorted.length - 1) * p;
      const base = Math.floor(pos);
      const next = sorted[base + 1] ?? sorted[base];
      return this.round2(sorted[base] + (pos - base) * (next - sorted[base]));
    };
    const [q1, median, q3] = [q(0.25), q(0.5), q(0.75)];
    const iqr = q3 - q1;
    const lo = q1 - 1.5 * iqr;
    const hi = q3 + 1.5 * iqr;
    const inliers = sorted.filter((v) => v >= lo && v <= hi);
    return {
      box: [inliers[0] ?? sorted[0], q1, median, q3, inliers[inliers.length - 1] ?? sorted[sorted.length - 1]],
      outliers: sorted.filter((v) => v < lo || v > hi),
    };
  }

  private isNumericValue(val: SqlCellValue): boolean {
    if (typeof val === 'number') return Number.isFinite(val);
    return typeof val === 'string' && val.trim() !== '' && !Number.isNaN(Number(val));
  }

  private toNumber(val: SqlCellValue): number {
    if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
    if (typeof val === 'string' && val.trim() !== '') {
      const n = Number(val);
      return Number.isFinite(n) ? n : 0;
    }
    return 0;
  }

  private round2(n: number): number {
    return Math.round(n * 100) / 100;
  }

  private formatCategoryLabel(raw: string): string {
    const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return raw;
    return `${MONTHS[parseInt(m[2], 10) - 1] ?? m[2]} ${parseInt(m[3], 10)}`;
  }

  private metricAlias(metric: string, idx = 0): string {
    if (metric.toUpperCase().startsWith('COUNT(')) return 'record_count';
    const col = this.extractColumnFromMetric(metric);
    const agg = metric.match(/^([A-Z]+)\(/i)?.[1];
    if (agg && col) return `${agg.toLowerCase()}_${col}`;
    return idx === 0 ? 'metric_value' : `metric_${idx + 1}`;
  }

  private errorResult(error: string): SqlQueryResult {
    return { ok: false, error, columns: [], rows: [], executionMs: 0, rowCount: 0 };
  }
}
