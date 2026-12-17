export type ThemeMode = 'light' | 'dark';

export type ChartType =
  | 'column'
  | 'bar'
  | 'line'
  | 'spline'
  | 'area'
  | 'areaspline'
  | 'pie'
  | 'scatter'
  | 'histogram'
  | 'boxplot'
  | 'heatmap'
  | 'treemap'
  | 'bubble';

export type ChartFamily =
  | 'bar_column'
  | 'line'
  | 'area'
  | 'pie'
  | 'scatter'
  | 'histogram'
  | 'boxplot'
  | 'heatmap'
  | 'treemap'
  | 'bubble';

export type AggregationFn = 'SUM' | 'AVG' | 'COUNT' | 'MIN' | 'MAX';

export interface MetricColumnSpec {
  column: string;
  agg: AggregationFn;
}

export type TimeGrain = 'day' | 'week' | 'month' | 'year';

export type TimeRange = 'Last 14 days' | 'Last 30 days' | 'All time';

export type ColorPaletteId = 'cobalt' | 'ocean' | 'amber' | 'aurora';

export type LegendPosition = 'top' | 'bottom' | 'left' | 'right';

export type StackingMode = 'none' | 'normal' | 'percent';

export interface DatasetColumn {
  name: string;
  sqlType: string;
  shortType: string;
  kind: 'time' | 'num' | 'str' | 'uuid';
}

export interface DatasetTable {
  name: string;
  columns: DatasetColumn[];
}

export interface DatasetDefinition {
  id: string;
  numericId?: number;
  label: string;
  engine: string;
  defaultTable: string;
  tables: DatasetTable[];
  metrics: string[];
  schemaLoaded?: boolean;
}

export type ChartDataPoint =
  | number
  | [number, number]
  | [number, number, number]
  | [number, number, number, number, number]
  | {
      id?: string;
      parent?: string;
      name?: string;
      x?: number;
      y?: number;
      z?: number;
      value?: number;
      colorValue?: number;
      color?: string;
    };

export interface ChartSeries {
  name: string;
  data: ChartDataPoint[];
  type?: string;
}

export interface ChartConfig {
  id: string;
  persisted?: boolean;
  title: string;
  subtitle: string;
  chartType: ChartType;
  colSpan: 4 | 6 | 8 | 12;
  datasetId: string;
  tableName: string;

  // Data selection
  xColumn?: string;
  timeColumn: string;
  timeGrain: TimeGrain;
  timeRange: TimeRange;
  metric: string;
  yColumns?: MetricColumnSpec[];
  zColumn?: string;
  groupBy: string;
  sortDirection?: 'asc' | 'desc';

  // Appearance
  showLegend: boolean;
  legendPosition?: LegendPosition;
  showDataLabels?: boolean;
  colorPalette?: ColorPaletteId;
  showGridlines?: boolean;
  stacked: boolean;
  barOrientation?: 'vertical' | 'horizontal';
  stackingMode?: StackingMode;
  lineStyle?: 'straight' | 'smooth' | 'step';
  showMarkers?: boolean;
  areaSmooth?: boolean;
  pieInnerSize?: number;
  showTrendLine?: boolean;
  histogramBins?: number;
  showBellCurve?: boolean;
  showOutliers?: boolean;
  treemapColorMode?: 'category' | 'value';

  // Query & rendered data
  sqlQuery: string;
  yAxisFormat?: 'currency_k' | 'hours' | 'percent' | 'count';
  categories?: string[];
  yCategories?: string[];
  rawValues?: number[];
  outliers?: [number, number][];
  series?: ChartSeries[];
}

export interface DashboardItem {
  id: string;
  title: string;
  datasetId: string;
  backendDatasetId?: number;
  description: string;
  updatedAt: string;
  isFavorite: boolean;
  shareToken: string;
  charts: ChartConfig[];
}

export type SqlCellValue = string | number | boolean | null | undefined;

export interface SqlQueryResult {
  ok: boolean;
  error?: string;
  columns: string[];
  rows: Record<string, SqlCellValue>[];
  executionMs: number;
  rowCount: number;
}
