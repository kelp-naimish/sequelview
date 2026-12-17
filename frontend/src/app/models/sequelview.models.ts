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
  | 'bubble'
  | 'progress';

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

export interface ProgressItem {
  label: string;
  percentage: number;
  displayValue: string;
  colorRole: 'primary' | 'secondary' | 'tertiary';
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

  // Pick the data
  xColumn?: string;
  timeColumn: string;
  timeGrain: TimeGrain;
  timeRange: TimeRange;
  metric: string;
  yColumns?: MetricColumnSpec[];
  zColumn?: string;
  groupBy: string;
  sortDirection?: 'asc' | 'desc';
  topN?: number | null;
  rowLimit: number;

  // Change the look (common)
  xAxisTitle?: string;
  yAxisTitle?: string;
  showLegend: boolean;
  legendPosition?: LegendPosition;
  showDataLabels?: boolean;
  tooltipPrefix?: string;
  tooltipSuffix?: string;
  colorPalette?: ColorPaletteId;
  showGridlines?: boolean;
  axisMargin?: number;

  // Bar / Column options
  stacked: boolean;
  barOrientation?: 'vertical' | 'horizontal';
  stackingMode?: StackingMode;
  barWidth?: number;
  barBorderRadius?: number;

  // Line options
  lineStyle?: 'straight' | 'smooth' | 'step';
  showMarkers?: boolean;
  lineWidth?: number;
  lineDashed?: boolean;

  // Area options
  areaSmooth?: boolean;
  fillOpacity?: number;

  // Pie / Donut options
  pieInnerSize?: number;
  pieLabelFormat?: 'name_percent' | 'name' | 'percent' | 'value';
  pieStartAngle?: number;
  pieSliceGap?: number;

  // Scatter options
  scatterDotSize?: number;
  scatterDotShape?: 'circle' | 'square' | 'diamond' | 'triangle';
  showTrendLine?: boolean;

  // Histogram options
  histogramBins?: number;
  histogramGap?: number;
  showBellCurve?: boolean;

  // Box plot options
  showOutliers?: boolean;
  whiskerStyle?: 'solid' | 'dash';
  boxColor?: string;

  // Heatmap options
  heatmapLowColor?: string;
  heatmapHighColor?: string;
  heatmapBorderWidth?: number;

  // Treemap options
  treemapLayout?: 'squarified' | 'stripes' | 'sliceAndDice' | 'strip';
  treemapColorMode?: 'category' | 'value';

  // Bubble options
  bubbleMinSize?: number;
  bubbleMaxSize?: number;
  bubbleOpacity?: number;

  // Query & rendered data
  sqlQuery: string;
  footerLeft?: string;
  footerRight?: string;
  yAxisFormat?: 'currency_k' | 'hours' | 'percent' | 'count';
  progressItems?: ProgressItem[];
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
  visualizationCountOverride?: number;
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
