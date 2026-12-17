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

@Injectable({ providedIn: 'root' })
export class SqlEngineService {
  private readonly api = inject(ApiService);

  readonly backendDatasets = signal<DatasetDefinition[]>([]);
  readonly backendConnected = signal<boolean>(false);
  readonly activeDatasets = computed(() => this.backendDatasets());

  setBackendDatasets(summaries: BackendDatasetSummary[]): void {
    this.backendConnected.set(true);
    const existingByKey = new Map(this.backendDatasets().map((d) => [d.id, d]));
    const mapped: DatasetDefinition[] = summaries.map((s) => {
      const prev = existingByKey.get(s.key);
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
    });
    this.backendDatasets.set(mapped);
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
    if (!current || !this.backendConnected() || !current.numericId) {
      return current;
    }
    if (current.schemaLoaded) {
      return current;
    }

    try {
      const schema = await firstValueFrom(this.api.getDatasetSchema(current.numericId));
      const defaultTable = schema.tables[0]?.name ?? '';
      const updated: DatasetDefinition = {
        ...current,
        defaultTable,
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
      return {
        ok: false,
        error: 'Backend dataset unavailable.',
        columns: [],
        rows: [],
        executionMs: 0,
        rowCount: 0,
      };
    }

    try {
      return await firstValueFrom(this.api.getSampleRows(ds.numericId, tableName, limit));
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : `Unable to load sample rows from "${tableName}".`,
        columns: [],
        rows: [],
        executionMs: 0,
        rowCount: 0,
      };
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
    rowLimit: number;
    isTimeX?: boolean;
  }): string {
    const table = config.tableName;
    if (!table) return '';

    const chartType = config.chartType ?? 'column';
    const sortDir = (config.sortDirection ?? 'desc').toUpperCase();
    const xCol = config.xColumn || config.timeColumn;
    const yExprs = this.resolveMetricExpressions(config.metric, config.yColumns);
    const firstNumCol = this.extractColumnFromMetric(yExprs[0] ?? config.metric);

    if (chartType === 'scatter') {
      const cols = [xCol || firstNumCol, firstNumCol].filter(Boolean);
      if (config.groupBy) cols.push(config.groupBy);
      return `SELECT\n  ${cols.join(',\n  ')}\nFROM ${table}\nLIMIT ${config.rowLimit || 1000};`;
    }

    if (chartType === 'bubble') {
      const cols = [
        xCol || firstNumCol,
        firstNumCol,
        config.zColumn || firstNumCol,
      ].filter(Boolean);
      if (config.groupBy) cols.push(config.groupBy);
      return `SELECT\n  ${cols.join(',\n  ')}\nFROM ${table}\nLIMIT ${config.rowLimit || 1000};`;
    }

    if (chartType === 'histogram') {
      return `SELECT\n  ${firstNumCol} AS value\nFROM ${table}\nLIMIT ${config.rowLimit || 1000};`;
    }

    if (chartType === 'boxplot') {
      const catCol = xCol || config.groupBy;
      const selectCols = catCol ? [`${catCol} AS category`, `${firstNumCol} AS value`] : [`${firstNumCol} AS value`];
      return `SELECT\n  ${selectCols.join(',\n  ')}\nFROM ${table}\nLIMIT ${config.rowLimit || 1000};`;
    }

    if (chartType === 'heatmap') {
      const catX = xCol;
      const catY = config.groupBy;
      if (!catX || !catY) {
        return `SELECT * FROM ${table} LIMIT ${config.rowLimit || 1000};`;
      }
      return `SELECT\n  ${catX},\n  ${catY},\n  ${yExprs[0]} AS value\nFROM ${table}\nGROUP BY 1, 2\nORDER BY 1 ${sortDir};`;
    }

    if (chartType === 'treemap') {
      const cat = xCol;
      const parts: string[] = [];
      const groups: string[] = [];
      if (cat) {
        parts.push(cat);
        groups.push('1');
      }
      if (config.groupBy && config.groupBy !== cat) {
        parts.push(config.groupBy);
        groups.push(String(groups.length + 1));
      }
      parts.push(`${yExprs[0]} AS value`);
      const groupLine = groups.length > 0 ? `\nGROUP BY ${groups.join(', ')}` : '';
      return `SELECT\n  ${parts.join(',\n  ')}\nFROM ${table}${groupLine}\nORDER BY ${groups.length + 1} ${sortDir};`;
    }

    const selectParts: string[] = [];
    const groupParts: string[] = [];

    const useTimeTrunc =
      Boolean(xCol) &&
      (config.isTimeX ?? (xCol === config.timeColumn && Boolean(config.timeColumn))) &&
      chartType !== 'pie';

    if (useTimeTrunc && xCol) {
      selectParts.push(`date_trunc('${config.timeGrain}', ${xCol}) AS period`);
      groupParts.push('1');
    } else if (xCol) {
      selectParts.push(xCol);
      groupParts.push('1');
    }

    if (config.groupBy && chartType !== 'pie' && yExprs.length <= 1) {
      selectParts.push(config.groupBy);
      groupParts.push(String(groupParts.length + 1));
    }

    yExprs.forEach((expr, idx) => {
      const alias = this.metricAlias(expr, idx);
      selectParts.push(`${expr} AS ${alias}`);
    });

    const lines = ['SELECT', `  ${selectParts.join(',\n  ')}`, `FROM ${table}`];
    if (groupParts.length > 0) {
      lines.push(`GROUP BY ${groupParts.join(', ')}`);
      const orderIdx = chartType === 'pie' ? groupParts.length + 1 : 1;
      lines.push(`ORDER BY ${orderIdx} ${sortDir}`);
    }
    if (config.rowLimit && config.rowLimit !== 1000) {
      lines.push(`LIMIT ${config.rowLimit}`);
    }
    return `${lines.join('\n')};`;
  }

  async executeSqlAsync(
    datasetId: string,
    sql: string,
    limit = 1000,
  ): Promise<SqlQueryResult> {
    const cleaned = sql.trim();
    if (!cleaned) {
      return {
        ok: false,
        error: 'Enter a SELECT query to run against the dataset.',
        columns: [],
        rows: [],
        executionMs: 0,
        rowCount: 0,
      };
    }

    const ds = this.getDataset(datasetId);
    if (!this.backendConnected() || !ds?.numericId) {
      return {
        ok: false,
        error: 'Backend SQL engine is not connected.',
        columns: [],
        rows: [],
        executionMs: 0,
        rowCount: 0,
      };
    }

    try {
      return await firstValueFrom(this.api.runSql(ds.numericId, sql, limit));
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Backend SQL query failed',
        columns: [],
        rows: [],
        executionMs: 0,
        rowCount: 0,
      };
    }
  }

  async deriveChartSeriesFromConfigAsync(config: ChartConfig): Promise<{
    categories: string[];
    yCategories?: string[];
    rawValues?: number[];
    outliers?: [number, number][];
    series: ChartSeries[];
    sqlResult: SqlQueryResult;
  }> {
    const sqlResult = await this.executeSqlAsync(
      config.datasetId,
      config.sqlQuery,
      config.rowLimit,
    );
    return this.deriveChartSeriesFromResult(config, sqlResult);
  }

  deriveChartSeriesFromResult(
    config: ChartConfig,
    sqlResult: SqlQueryResult,
  ): {
    categories: string[];
    yCategories?: string[];
    rawValues?: number[];
    outliers?: [number, number][];
    series: ChartSeries[];
    sqlResult: SqlQueryResult;
  } {
    if (!sqlResult.ok || sqlResult.rows.length === 0) {
      return {
        categories: [],
        yCategories: undefined,
        rawValues: undefined,
        outliers: undefined,
        series: [],
        sqlResult,
      };
    }

    const cols = sqlResult.columns;
    const rows = sqlResult.rows;
    const firstRow = rows[0];

    if (config.chartType === 'histogram') {
      const numCol = cols.find((c) => this.isNumericValue(firstRow[c])) ?? cols[0];
      const rawValues = rows
        .map((r) => this.toNumber(r[numCol]))
        .filter((n) => Number.isFinite(n));
      return {
        categories: [],
        rawValues,
        series: [{ name: numCol, data: rawValues }],
        sqlResult,
      };
    }

    if (config.chartType === 'scatter') {
      const xCol = cols[0];
      const yCol = cols[1] ?? cols[0];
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
        .map(([name, pts]) => ({ name, data: pts }));

      if (config.showTrendLine) {
        const allPts = Array.from(groups.values()).flat();
        const trend = this.computeLinearTrend(allPts);
        if (trend.length === 2) {
          series.push({ name: 'Trend line', type: 'line', data: trend });
        }
      }

      return { categories: [], series, sqlResult };
    }

    if (config.chartType === 'bubble') {
      const xCol = cols[0];
      const yCol = cols[1] ?? cols[0];
      const zCol = cols[2] ?? yCol;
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
        .map(([name, pts]) => ({ name, data: pts }));

      return { categories: [], series, sqlResult };
    }

    if (config.chartType === 'boxplot') {
      const catCol = cols[0];
      const valCol =
        cols.find((c, i) => i > 0 && this.isNumericValue(firstRow[c])) ??
        cols[cols.length - 1];
      const byCat = new Map<string, number[]>();
      for (const r of rows) {
        const cat = String(r[catCol] ?? 'Group');
        const arr = byCat.get(cat) ?? [];
        arr.push(this.toNumber(r[valCol]));
        byCat.set(cat, arr);
      }

      let categories = Array.from(byCat.keys());
      if (config.sortDirection === 'desc') {
        categories.sort((a, b) => b.localeCompare(a));
      } else if (config.sortDirection === 'asc') {
        categories.sort((a, b) => a.localeCompare(b));
      }
      if (config.topN && config.topN > 0) {
        categories = categories.slice(0, config.topN);
      }

      const boxes: [number, number, number, number, number][] = [];
      const outliers: [number, number][] = [];

      categories.forEach((cat, idx) => {
        const vals = [...(byCat.get(cat) ?? [])].sort((a, b) => a - b);
        const stats = this.computeBoxStats(vals);
        boxes.push(stats.box);
        for (const o of stats.outliers) {
          outliers.push([idx, o]);
        }
      });

      return {
        categories,
        outliers,
        series: [{ name: valCol, data: boxes }],
        sqlResult,
      };
    }

    if (config.chartType === 'heatmap') {
      const xCol = cols[0];
      const yCol = cols[1] ?? cols[0];
      const valCol = cols[2] ?? cols[cols.length - 1];

      const xCats = Array.from(
        new Set(rows.map((r) => this.formatCategoryLabel(String(r[xCol] ?? '')))),
      ).slice(0, 18);
      const yCats = Array.from(
        new Set(rows.map((r) => String(r[yCol] ?? ''))),
      ).slice(0, 14);

      const points: [number, number, number][] = [];
      for (const r of rows) {
        const xLabel = this.formatCategoryLabel(String(r[xCol] ?? ''));
        const yLabel = String(r[yCol] ?? '');
        const xi = xCats.indexOf(xLabel);
        const yi = yCats.indexOf(yLabel);
        if (xi >= 0 && yi >= 0) {
          points.push([xi, yi, this.toNumber(r[valCol])]);
        }
      }

      return {
        categories: xCats,
        yCategories: yCats,
        series: [{ name: valCol, data: points }],
        sqlResult,
      };
    }

    if (config.chartType === 'treemap') {
      const catCol = cols[0];
      const hasSub = cols.length >= 3 && !this.isNumericValue(firstRow[cols[1]]);
      const subCol = hasSub ? cols[1] : null;
      const valCol =
        cols.find((c, i) => i > 0 && this.isNumericValue(firstRow[c])) ??
        cols[cols.length - 1];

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
          points.push({
            name: String(r[subCol] ?? ''),
            parent: `p_${pName}`,
            value: val,
            colorValue: val,
          });
        }
      } else {
        const totals = new Map<string, number>();
        for (const r of rows) {
          const name = String(r[catCol] ?? 'Item');
          totals.set(name, (totals.get(name) ?? 0) + this.toNumber(r[valCol]));
        }
        let entries = Array.from(totals.entries()).sort((a, b) => b[1] - a[1]);
        if (config.topN && config.topN > 0 && entries.length > config.topN) {
          const top = entries.slice(0, config.topN);
          const othersSum = entries
            .slice(config.topN)
            .reduce((acc, [, v]) => acc + v, 0);
          entries = [...top, ['Others', Math.round(othersSum * 100) / 100]];
        }
        for (const [name, val] of entries) {
          points.push({ name, value: Math.max(0, val), colorValue: val });
        }
      }

      return {
        categories: [],
        series: [{ name: valCol, data: points }],
        sqlResult,
      };
    }

    if (config.chartType === 'pie') {
      const valueCol =
        cols.find((c) => this.isNumericValue(firstRow[c])) ?? cols[cols.length - 1];
      const labelCol = cols.length >= 3 ? cols[1] : cols[0];
      const totals = new Map<string, number>();
      for (const r of rows) {
        const key = String(r[labelCol] ?? 'Other');
        totals.set(key, (totals.get(key) ?? 0) + this.toNumber(r[valueCol]));
      }
      let entries = Array.from(totals.entries());
      if (config.sortDirection === 'asc') {
        entries.sort((a, b) => a[1] - b[1]);
      } else {
        entries.sort((a, b) => b[1] - a[1]);
      }
      if (config.topN && config.topN > 0 && entries.length > config.topN) {
        const top = entries.slice(0, config.topN);
        const othersSum = entries
          .slice(config.topN)
          .reduce((acc, [, v]) => acc + v, 0);
        entries = [...top, ['Others', Math.round(othersSum * 100) / 100]];
      }
      return {
        categories: entries.map(([k]) => k),
        series: [
          {
            name: config.metric || valueCol,
            data: entries.map(([, v]) => Math.round(v * 100) / 100),
          },
        ],
        sqlResult,
      };
    }

    const xCol = cols[0];
    const numericCols = cols.filter((c, i) => i > 0 && this.isNumericValue(firstRow[c]));
    const nonNumericGroupCol =
      cols.length >= 3 && !this.isNumericValue(firstRow[cols[1]]) ? cols[1] : null;
    const valueCols = numericCols.length > 0 ? numericCols : [cols[cols.length - 1]];

    if (!nonNumericGroupCol && valueCols.length > 1) {
      const orderedRows = [...rows];
      if (config.sortDirection === 'asc') {
        orderedRows.sort((a, b) => String(a[xCol] ?? '').localeCompare(String(b[xCol] ?? '')));
      } else if (config.sortDirection === 'desc') {
        orderedRows.sort((a, b) => String(b[xCol] ?? '').localeCompare(String(a[xCol] ?? '')));
      }
      const categories = orderedRows.map((r) => this.formatCategoryLabel(String(r[xCol] ?? '')));
      const series: ChartSeries[] = valueCols.map((vc) => ({
        name: vc,
        data: orderedRows.map((r) => this.toNumber(r[vc])),
      }));
      return { categories, series, sqlResult };
    }

    const valueCol = valueCols[0];

    if (nonNumericGroupCol) {
      const catTotals = new Map<string, number>();
      for (const r of rows) {
        const rawCat = String(r[xCol] ?? '');
        catTotals.set(rawCat, (catTotals.get(rawCat) ?? 0) + this.toNumber(r[valueCol]));
      }

      let rawCats = Array.from(catTotals.keys());
      let othersSet: Set<string> | null = null;

      if (config.topN && config.topN > 0 && rawCats.length > config.topN) {
        const byTotal = [...catTotals.entries()].sort((a, b) => b[1] - a[1]);
        rawCats = byTotal.slice(0, config.topN).map(([k]) => k);
        othersSet = new Set(byTotal.slice(config.topN).map(([k]) => k));
      }

      if (config.sortDirection === 'desc') {
        rawCats.sort((a, b) => b.localeCompare(a));
      } else {
        rawCats.sort((a, b) => a.localeCompare(b));
      }
      if (!config.topN) {
        rawCats = rawCats.slice(-16);
      }

      const groupNames = Array.from(
        new Set(rows.map((r) => String(r[nonNumericGroupCol] ?? ''))),
      ).slice(0, 6);

      const categories = rawCats.map((c) => this.formatCategoryLabel(c));
      if (othersSet && othersSet.size > 0) {
        categories.push('Others');
      }

      const series: ChartSeries[] = groupNames.map((gName) => {
        const data = rawCats.map((rawCat) =>
          rows
            .filter(
              (r) =>
                String(r[xCol]) === rawCat &&
                String(r[nonNumericGroupCol]) === gName,
            )
            .reduce((acc, r) => acc + this.toNumber(r[valueCol]), 0),
        );
        if (othersSet && othersSet.size > 0) {
          const othersVal = rows
            .filter(
              (r) =>
                othersSet.has(String(r[xCol] ?? '')) &&
                String(r[nonNumericGroupCol]) === gName,
            )
            .reduce((acc, r) => acc + this.toNumber(r[valueCol]), 0);
          data.push(Math.round(othersVal * 100) / 100);
        }
        return { name: gName, data };
      });

      return { categories, series, sqlResult };
    }

    const catTotals = new Map<string, number>();
    for (const r of rows) {
      const rawCat = String(r[xCol] ?? '');
      catTotals.set(rawCat, (catTotals.get(rawCat) ?? 0) + this.toNumber(r[valueCol]));
    }

    let entries = Array.from(catTotals.entries());
    if (config.topN && config.topN > 0 && entries.length > config.topN) {
      const byVal = [...entries].sort((a, b) => b[1] - a[1]);
      const kept = byVal.slice(0, config.topN);
      const othersSum = byVal
        .slice(config.topN)
        .reduce((acc, [, v]) => acc + v, 0);
      entries = [...kept, ['Others', Math.round(othersSum * 100) / 100]];
    } else {
      if (config.sortDirection === 'desc') {
        entries.sort((a, b) => b[0].localeCompare(a[0]));
      } else {
        entries.sort((a, b) => a[0].localeCompare(b[0]));
      }
      entries = entries.slice(-16);
    }

    return {
      categories: entries.map(([c]) => this.formatCategoryLabel(c)),
      series: [
        {
          name: this.metricAlias(config.metric || valueCol),
          data: entries.map(([, v]) => Math.round(v * 100) / 100),
        },
      ],
      sqlResult,
    };
  }

  parseMetricToSpec(metric: string): MetricColumnSpec {
    const m = metric.match(/^(SUM|AVG|COUNT|MIN|MAX)\(\s*([^)]+)\s*\)$/i);
    if (m) {
      return {
        agg: m[1].toUpperCase() as AggregationFn,
        column: m[2].trim(),
      };
    }
    return { agg: 'COUNT', column: '*' };
  }

  private resolveMetricExpressions(
    primaryMetric: string,
    yColumns?: MetricColumnSpec[],
  ): string[] {
    if (yColumns && yColumns.length > 0) {
      return yColumns.map((y) =>
        y.agg === 'COUNT' && (!y.column || y.column === '*')
          ? 'COUNT(*)'
          : `${y.agg}(${y.column})`,
      );
    }
    return [primaryMetric || 'COUNT(*)'];
  }

  private extractColumnFromMetric(metric: string): string {
    const m = metric.match(/\(\s*([^)*]+)\s*\)/);
    return m ? m[1].trim() : '';
  }

  private computeLinearTrend(points: [number, number][]): [number, number][] {
    if (points.length < 2) return [];
    let sumX = 0;
    let sumY = 0;
    let sumXY = 0;
    let sumXX = 0;
    let minX = Infinity;
    let maxX = -Infinity;

    for (const [x, y] of points) {
      sumX += x;
      sumY += y;
      sumXY += x * y;
      sumXX += x * x;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
    }

    const n = points.length;
    const denom = n * sumXX - sumX * sumX;
    if (Math.abs(denom) < 1e-12 || minX === maxX) return [];
    const slope = (n * sumXY - sumX * sumY) / denom;
    const intercept = (sumY - slope * sumX) / n;
    return [
      [minX, Math.round((slope * minX + intercept) * 100) / 100],
      [maxX, Math.round((slope * maxX + intercept) * 100) / 100],
    ];
  }

  private computeBoxStats(sortedVals: number[]): {
    box: [number, number, number, number, number];
    outliers: number[];
  } {
    if (sortedVals.length === 0) {
      return { box: [0, 0, 0, 0, 0], outliers: [] };
    }
    const quantile = (arr: number[], q: number): number => {
      const pos = (arr.length - 1) * q;
      const base = Math.floor(pos);
      const rest = pos - base;
      const next = arr[base + 1] ?? arr[base];
      return Math.round((arr[base] + rest * (next - arr[base])) * 100) / 100;
    };

    const q1 = quantile(sortedVals, 0.25);
    const median = quantile(sortedVals, 0.5);
    const q3 = quantile(sortedVals, 0.75);
    const iqr = q3 - q1;
    const lowerFence = q1 - 1.5 * iqr;
    const upperFence = q3 + 1.5 * iqr;

    const inliers = sortedVals.filter((v) => v >= lowerFence && v <= upperFence);
    const outliers = sortedVals.filter((v) => v < lowerFence || v > upperFence);
    const min = inliers[0] ?? sortedVals[0];
    const max = inliers[inliers.length - 1] ?? sortedVals[sortedVals.length - 1];

    return {
      box: [min, q1, median, q3, max],
      outliers,
    };
  }

  private isNumericValue(val: SqlCellValue): boolean {
    if (typeof val === 'number') return Number.isFinite(val);
    if (typeof val === 'string' && val.trim() !== '') {
      return !Number.isNaN(Number(val));
    }
    return false;
  }

  private toNumber(val: SqlCellValue): number {
    if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
    if (typeof val === 'string' && val.trim() !== '') {
      const parsed = Number(val);
      return Number.isFinite(parsed) ? parsed : 0;
    }
    return 0;
  }

  private formatCategoryLabel(raw: string): string {
    const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return raw;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const mIdx = parseInt(match[2], 10) - 1;
    const day = parseInt(match[3], 10);
    return `${months[mIdx] ?? match[2]} ${day}`;
  }

  private metricAlias(metric: string, idx = 0): string {
    const col = this.extractColumnFromMetric(metric);
    const aggMatch = metric.match(/^([A-Z]+)\(/i);
    if (metric.toUpperCase().startsWith('COUNT(')) return 'record_count';
    if (aggMatch && col) {
      return `${aggMatch[1].toLowerCase()}_${col}`;
    }
    return idx === 0 ? 'metric_value' : `metric_${idx + 1}`;
  }
}
