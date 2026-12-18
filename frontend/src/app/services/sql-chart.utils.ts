import {
  ChartConfig,
  ChartDataPoint,
  ChartSeries,
  ChartType,
  SqlCellValue,
  SqlQueryResult,
  TimeGrain,
  TimeRange,
} from '../models/sequelview.models';

export interface DerivedChartData {
  categories: string[];
  yCategories?: string[];
  rawValues?: number[];
  outliers?: [number, number][];
  series: ChartSeries[];
  sqlResult: SqlQueryResult;
}

export interface ChartBuilderSqlConfig {
  chartType?: ChartType;
  tableName: string;
  xColumn?: string;
  timeGrain: TimeGrain;
  timeRange: TimeRange;
  yColumn?: string;
  zColumn?: string;
  groupBy: string;
  sortDirection?: 'asc' | 'desc';
  isTimeX?: boolean;
}

type SqlRow = Record<string, SqlCellValue>;
type PartialChartData = Omit<DerivedChartData, 'sqlResult'>;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function toFiniteNumber(val: SqlCellValue): number | null {
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  if (typeof val === 'string' && val.trim() !== '') {
    const n = Number(val);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

const toNum = (val: SqlCellValue): number => toFiniteNumber(val) ?? 0;
const round2 = (n: number): number => Math.round(n * 100) / 100;

function formatCategoryLabel(raw: string): string {
  const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${MONTHS[Number(m[2]) - 1] ?? m[2]} ${Number(m[3])}` : raw;
}

function formatSql(
  table: string,
  columns: string[],
  groupCount = 0,
  orderBy = 1,
  sortDir = 'DESC',
): string {
  const lines = ['SELECT', `  ${columns.join(',\n  ')}`, `FROM ${table}`];
  if (groupCount > 0) {
    const groupPositions = Array.from({ length: groupCount }, (_, i) => i + 1).join(', ');
    lines.push(`GROUP BY ${groupPositions}`, `ORDER BY ${orderBy} ${sortDir}`);
  }
  return `${lines.join('\n')};`;
}

/** Builds a SELECT query from the visual chart builder fields. */
export function buildChartSql(config: ChartBuilderSqlConfig): string {
  const { tableName, xColumn: x = '', yColumn: y = '', zColumn: z = '', groupBy } = config;
  if (!tableName) return '';

  const chartType = config.chartType ?? 'column';
  const sortDir = (config.sortDirection ?? 'desc').toUpperCase();
  const countExpr = y ? `COUNT(${y})` : 'COUNT(*)';

  switch (chartType) {
    case 'scatter':
    case 'bubble': {
      if (!x || !y || (chartType === 'bubble' && !z)) return '';
      const cols = chartType === 'bubble' ? [x, y, z] : [x, y];
      if (groupBy) cols.push(groupBy);
      return formatSql(tableName, cols);
    }

    case 'histogram':
      return y ? formatSql(tableName, [`${y} AS value`]) : '';

    case 'boxplot':
      return y
        ? formatSql(tableName, x ? [`${x} AS category`, `${y} AS value`] : [`${y} AS value`])
        : '';

    case 'heatmap':
      return x && groupBy
        ? formatSql(tableName, [x, groupBy, `${countExpr} AS value`], 2, 1, sortDir)
        : '';

    case 'treemap': {
      if (!x) return '';
      const dims = groupBy && groupBy !== x ? [x, groupBy] : [x];
      return formatSql(tableName, [...dims, `${countExpr} AS value`], dims.length, dims.length + 1, sortDir);
    }

    default: {
      if (!x) return '';
      const isPie = chartType === 'pie';
      const xExpr = !isPie && config.isTimeX ? `date_trunc('${config.timeGrain}', ${x}) AS period` : x;
      const dims = !isPie && groupBy ? [xExpr, groupBy] : [xExpr];
      const alias = y ? `count_${y}` : 'count';
      return formatSql(tableName, [...dims, `${countExpr} AS ${alias}`], dims.length, isPie ? dims.length + 1 : 1, sortDir);
    }
  }
}

/** Transforms SQL rows into Highcharts-ready series and categories for the configured chart type. */
export function deriveChartData(config: ChartConfig, sqlResult: SqlQueryResult): DerivedChartData {
  if (!sqlResult.ok || sqlResult.rows.length === 0) {
    return { categories: [], series: [], sqlResult };
  }
  return { ...deriveByChartType(config, sqlResult.columns, sqlResult.rows), sqlResult };
}

function deriveByChartType(config: ChartConfig, cols: string[], rows: SqlRow[]): PartialChartData {
  const first = rows[0];

  switch (config.chartType) {
    case 'histogram': {
      const col = findNumericCol(cols, first, 0, cols[0]);
      const rawValues = rows.map((r) => toNum(r[col]));
      return { categories: [], rawValues, series: [{ name: col, data: rawValues }] };
    }
    case 'scatter':
      return deriveScatter(config, cols, rows);
    case 'bubble':
      return deriveBubble(cols, rows);
    case 'boxplot':
      return deriveBoxplot(config, cols, rows, first);
    case 'heatmap':
      return deriveHeatmap(cols, rows);
    case 'treemap':
      return deriveTreemap(cols, rows, first);
    case 'pie':
      return derivePie(config, cols, rows, first);
    default:
      return deriveCartesian(config, cols, rows, first);
  }
}

function deriveScatter(config: ChartConfig, cols: string[], rows: SqlRow[]): PartialChartData {
  const [xCol, yCol = cols[0]] = cols;
  const gCol = cols[2];
  const groups = groupRows<[number, number]>(
    rows,
    (r) => (gCol ? String(r[gCol] ?? 'Series') : `${yCol} vs ${xCol}`),
    (r) => [toNum(r[xCol]), toNum(r[yCol])],
  );

  const series: ChartSeries[] = Array.from(groups.entries())
    .slice(0, 6)
    .map(([name, data]) => ({ name, data }));

  if (config.showTrendLine) {
    const trend = computeLinearTrend(Array.from(groups.values()).flat());
    if (trend.length === 2) series.push({ name: 'Trend line', type: 'line', data: trend });
  }
  return { categories: [], series };
}

function deriveBubble(cols: string[], rows: SqlRow[]): PartialChartData {
  const [xCol, yCol = cols[0], zCol = yCol] = cols;
  const gCol = cols[3];
  const groups = groupRows<ChartDataPoint>(
    rows,
    (r) => (gCol ? String(r[gCol] ?? 'Series') : `${yCol} / ${zCol}`),
    (r) => ({
      x: toNum(r[xCol]),
      y: toNum(r[yCol]),
      z: Math.max(0.01, Math.abs(toNum(r[zCol]))),
      name: gCol ? String(r[gCol] ?? '') : undefined,
    }),
  );

  return {
    categories: [],
    series: Array.from(groups.entries()).slice(0, 6).map(([name, data]) => ({ name, data })),
  };
}

function deriveBoxplot(config: ChartConfig, cols: string[], rows: SqlRow[], first: SqlRow): PartialChartData {
  const catCol = cols[0];
  const valCol = findNumericCol(cols, first, 1);
  const byCat = groupRows(rows, (r) => String(r[catCol] ?? 'Group'), (r) => toNum(r[valCol]));

  const categories = Array.from(byCat.keys());
  if (config.sortDirection) {
    const desc = config.sortDirection === 'desc';
    categories.sort((a, b) => (desc ? b.localeCompare(a) : a.localeCompare(b)));
  }

  const boxes: [number, number, number, number, number][] = [];
  const outliers: [number, number][] = [];
  categories.forEach((cat, idx) => {
    const stats = computeBoxStats([...(byCat.get(cat) ?? [])].sort((a, b) => a - b));
    boxes.push(stats.box);
    for (const o of stats.outliers) outliers.push([idx, o]);
  });

  return { categories, outliers, series: [{ name: valCol, data: boxes }] };
}

function deriveHeatmap(cols: string[], rows: SqlRow[]): PartialChartData {
  const [xCol, yCol = cols[0], valCol = cols[cols.length - 1]] = cols;
  const xLabel = (r: SqlRow) => formatCategoryLabel(String(r[xCol] ?? ''));
  const yLabel = (r: SqlRow) => String(r[yCol] ?? '');

  const xCats = Array.from(new Set(rows.map(xLabel))).slice(0, 18);
  const yCats = Array.from(new Set(rows.map(yLabel))).slice(0, 14);
  const xIdx = new Map(xCats.map((c, i) => [c, i]));
  const yIdx = new Map(yCats.map((c, i) => [c, i]));

  const points: [number, number, number][] = [];
  for (const r of rows) {
    const xi = xIdx.get(xLabel(r));
    const yi = yIdx.get(yLabel(r));
    if (xi !== undefined && yi !== undefined) points.push([xi, yi, toNum(r[valCol])]);
  }
  return { categories: xCats, yCategories: yCats, series: [{ name: valCol, data: points }] };
}

function deriveTreemap(cols: string[], rows: SqlRow[], first: SqlRow): PartialChartData {
  const catCol = cols[0];
  const subCol = cols.length >= 3 && toFiniteNumber(first[cols[1]]) === null ? cols[1] : null;
  const valCol = findNumericCol(cols, first, 1);

  if (!subCol) {
    const totals = sumByColumn(rows, catCol, valCol, 'Item');
    const points = Array.from(totals.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name, val]) => ({ name, value: Math.max(0, val), colorValue: val }));
    return { categories: [], series: [{ name: valCol, data: points }] };
  }

  const parents = new Set<string>();
  const points: ChartDataPoint[] = [];
  for (const r of rows) {
    const pName = String(r[catCol] ?? 'Group');
    if (!parents.has(pName)) {
      parents.add(pName);
      points.push({ id: `p_${pName}`, name: pName });
    }
    const val = Math.max(0, toNum(r[valCol]));
    points.push({ name: String(r[subCol] ?? ''), parent: `p_${pName}`, value: val, colorValue: val });
  }
  return { categories: [], series: [{ name: valCol, data: points }] };
}

function derivePie(config: ChartConfig, cols: string[], rows: SqlRow[], first: SqlRow): PartialChartData {
  const valueCol = findNumericCol(cols, first, 0);
  const labelCol = cols.length >= 3 ? cols[1] : cols[0];
  const totals = sumByColumn(rows, labelCol, valueCol, 'Other');
  const asc = config.sortDirection === 'asc';
  const entries = Array.from(totals.entries()).sort((a, b) => (asc ? a[1] - b[1] : b[1] - a[1]));

  return {
    categories: entries.map(([k]) => k),
    series: [{ name: valueCol, data: entries.map(([, v]) => round2(v)) }],
  };
}

function deriveCartesian(config: ChartConfig, cols: string[], rows: SqlRow[], first: SqlRow): PartialChartData {
  const xCol = cols[0];
  const groupCol = cols.length >= 3 && toFiniteNumber(first[cols[1]]) === null ? cols[1] : null;
  const valueCol = findNumericCol(cols, first, 1);

  const sortDesc = config.sortDirection === 'desc';
  const xKeys = Array.from(new Set(rows.map((r) => String(r[xCol] ?? ''))))
    .sort((a, b) => (sortDesc ? b.localeCompare(a) : a.localeCompare(b)))
    .slice(-16);

  const seriesKeys = groupCol
    ? Array.from(new Set(rows.map((r) => String(r[groupCol] ?? '')))).slice(0, 6)
    : [valueCol];

  const sums = new Map<string, Map<string, number>>();
  for (const row of rows) {
    const sKey = groupCol ? String(row[groupCol] ?? '') : valueCol;
    const xKey = String(row[xCol] ?? '');
    const byX = sums.get(sKey) ?? new Map<string, number>();
    byX.set(xKey, (byX.get(xKey) ?? 0) + toNum(row[valueCol]));
    sums.set(sKey, byX);
  }

  return {
    categories: xKeys.map(formatCategoryLabel),
    series: seriesKeys.map((sKey) => ({
      name: sKey,
      data: xKeys.map((xKey) => round2(sums.get(sKey)?.get(xKey) ?? 0)),
    })),
  };
}

function findNumericCol(cols: string[], row: SqlRow, startIndex: number, fallback = cols[cols.length - 1]): string {
  return cols.find((c, i) => i >= startIndex && toFiniteNumber(row[c]) !== null) ?? fallback;
}

function groupRows<T>(rows: SqlRow[], getKey: (row: SqlRow) => string, mapRow: (row: SqlRow) => T): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const key = getKey(row);
    const list = groups.get(key) ?? [];
    list.push(mapRow(row));
    groups.set(key, list);
  }
  return groups;
}

function sumByColumn(rows: SqlRow[], keyCol: string, valCol: string, fallbackKey: string): Map<string, number> {
  const totals = new Map<string, number>();
  for (const r of rows) {
    const key = String(r[keyCol] ?? fallbackKey);
    totals.set(key, (totals.get(key) ?? 0) + toNum(r[valCol]));
  }
  return totals;
}

function computeLinearTrend(points: [number, number][]): [number, number][] {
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
    [minX, round2(slope * minX + intercept)],
    [maxX, round2(slope * maxX + intercept)],
  ];
}

function computeBoxStats(sorted: number[]): { box: [number, number, number, number, number]; outliers: number[] } {
  if (sorted.length === 0) return { box: [0, 0, 0, 0, 0], outliers: [] };
  const quantile = (p: number) => {
    const pos = (sorted.length - 1) * p;
    const base = Math.floor(pos);
    const next = sorted[base + 1] ?? sorted[base];
    return round2(sorted[base] + (pos - base) * (next - sorted[base]));
  };
  const [q1, median, q3] = [quantile(0.25), quantile(0.5), quantile(0.75)];
  const iqr = q3 - q1;
  const lo = q1 - 1.5 * iqr;
  const hi = q3 + 1.5 * iqr;
  const inliers = sorted.filter((v) => v >= lo && v <= hi);
  return {
    box: [inliers[0] ?? sorted[0], q1, median, q3, inliers[inliers.length - 1] ?? sorted[sorted.length - 1]],
    outliers: sorted.filter((v) => v < lo || v > hi),
  };
}
