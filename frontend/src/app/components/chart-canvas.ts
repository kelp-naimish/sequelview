import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  effect,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import Highcharts from 'highcharts';
import {
  ChartConfig,
  ChartSeries,
  ColorPaletteId,
  LegendPosition,
} from '../models/sequelview.models';
import { ThemeService } from '../services/theme.service';

const PALETTES: Record<ColorPaletteId, { light: string[]; dark: string[] }> = {
  cobalt: {
    light: ['#0037B0', '#006591', '#7F2500', '#15803D', '#6D28D9'],
    dark: ['#B7C4FF', '#89CEFF', '#FFB59C', '#6EE7B7', '#C4B5FD'],
  },
  ocean: {
    light: ['#0284C7', '#0D9488', '#2563EB', '#4F46E5', '#0891B2'],
    dark: ['#38BDF8', '#2DD4BF', '#60A5FA', '#818CF8', '#22D3EE'],
  },
  amber: {
    light: ['#B45309', '#DC2626', '#0F766E', '#1D4ED8', '#9333EA'],
    dark: ['#FBBF24', '#F87171', '#5EEAD4', '#93C5FD', '#D8B4FE'],
  },
  aurora: {
    light: ['#15803D', '#0369A1', '#7E22CE', '#BE123C', '#B45309'],
    dark: ['#4ADE80', '#38BDF8', '#C084FC', '#FB7185', '#FCD34D'],
  },
};

const LEGEND_POS: Record<
  LegendPosition,
  { align: Highcharts.AlignValue; verticalAlign: Highcharts.VerticalAlignValue; layout: Highcharts.OptionsLayoutValue }
> = {
  top: { align: 'center', verticalAlign: 'top', layout: 'horizontal' },
  bottom: { align: 'center', verticalAlign: 'bottom', layout: 'horizontal' },
  left: { align: 'left', verticalAlign: 'middle', layout: 'vertical' },
  right: { align: 'right', verticalAlign: 'middle', layout: 'vertical' },
};

const EXTRA_MODULE_TYPES = new Set(['boxplot', 'bubble', 'heatmap', 'treemap', 'histogram']);
let modulesLoadedPromise: Promise<void> | null = null;

function ensureHighchartsModules(): Promise<void> {
  if (!modulesLoadedPromise) {
    modulesLoadedPromise = Promise.all([
      import('highcharts/highcharts-more'),
      import('highcharts/modules/heatmap'),
      import('highcharts/modules/treemap'),
      import('highcharts/modules/histogram-bellcurve'),
    ])
      .then((mods) => {
        const hc = (Highcharts as unknown as { default?: typeof Highcharts }).default ?? Highcharts;
        for (const m of mods) {
          const fn = (m as unknown as { default?: unknown }).default ?? m;
          if (typeof fn === 'function') (fn as (h: typeof Highcharts) => void)(hc);
        }
      })
      .catch(() => undefined);
  }
  return modulesLoadedPromise;
}

@Component({
  selector: 'app-chart-canvas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block w-full', '[class.h-full]': '!compact()' },
  template: `
    <div
      #chartHost
      class="w-full"
      [class.h-56]="compact()"
      [class.h-full]="!compact()"
      [class.min-h-56]="!compact()"
      role="img"
      [attr.aria-label]="config().title || ariaLabel()"
    ></div>
  `,
})
export class ChartCanvas {
  readonly config = input.required<ChartConfig>();
  readonly compact = input<boolean>(false);
  readonly ariaLabel = input<string>('Highcharts data visualization');

  private readonly chartHost = viewChild<ElementRef<HTMLDivElement>>('chartHost');
  private readonly platformId = inject(PLATFORM_ID);
  private readonly theme = inject(ThemeService);
  private readonly destroyRef = inject(DestroyRef);

  private chartInstance: Highcharts.Chart | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private renderSeq = 0;

  constructor() {
    effect(() => {
      const host = this.chartHost()?.nativeElement;
      const isDark = this.theme.isDark();
      const cfg = this.config();
      const compact = this.compact();
      if (!isPlatformBrowser(this.platformId) || !host) return;

      const seq = ++this.renderSeq;
      if (EXTRA_MODULE_TYPES.has(cfg.chartType)) {
        void ensureHighchartsModules().then(() => {
          if (seq === this.renderSeq) this.renderChart(host, cfg, isDark, compact);
        });
      } else {
        this.renderChart(host, cfg, isDark, compact);
      }

      if (!this.resizeObserver && typeof ResizeObserver !== 'undefined') {
        this.resizeObserver = new ResizeObserver(() => this.chartInstance?.reflow());
        this.resizeObserver.observe(host);
      }
    });

    this.destroyRef.onDestroy(() => {
      this.renderSeq++;
      this.resizeObserver?.disconnect();
      this.chartInstance?.destroy();
    });
  }

  private renderChart(
    container: HTMLDivElement,
    cfg: ChartConfig,
    isDark: boolean,
    compact: boolean,
  ): void {
    const hc = (Highcharts as unknown as { default?: typeof Highcharts }).default ?? Highcharts;
    this.chartInstance?.destroy();

    const paletteEntry = PALETTES[cfg.colorPalette ?? 'cobalt'] ?? PALETTES.cobalt;
    const palette = isDark ? paletteEntry.dark : paletteEntry.light;
    const textPrimary = isDark ? '#D3E4FE' : '#0B1C30';
    const textMuted = isDark ? '#C4C5D7' : '#434655';
    const axisLine = isDark ? '#434655' : '#C4C5D7';
    const gridLine = isDark ? '#1B2B3F' : '#E0E1F4';
    const surfaceBg = isDark ? '#0B1C30' : '#FFFFFF';
    const type = this.resolveHcChartType(cfg);
    const stacking =
      cfg.stackingMode && cfg.stackingMode !== 'none'
        ? cfg.stackingMode
        : cfg.stacked
          ? 'normal'
          : undefined;

    const yFormat = cfg.yAxisFormat ?? 'count';
    const formatY = (val: number): string => {
      if (yFormat === 'hours') return `${Math.round(val * 10) / 10}h`;
      if (yFormat === 'percent') return `${Math.round(val)}%`;
      if (yFormat === 'currency_k') {
        if (val === 0) return '$0';
        return Math.abs(val) >= 1000 ? `$${Math.round(val / 1000)}k` : `$${Math.round(val)}`;
      }
      return Math.round(val).toLocaleString('en-US');
    };

    const categories = cfg.categories ?? [];
    const rawSeries = cfg.series ?? [];
    const showLabels = Boolean(cfg.showDataLabels) && !compact;
    const showGrid = cfg.showGridlines !== false;
    const isAxisless = type === 'pie' || type === 'treemap';
    const isNumericAxis = ['scatter', 'bubble', 'histogram', 'boxplot'].includes(type);
    const legendPos = LEGEND_POS[cfg.legendPosition ?? 'bottom'] ?? LEGEND_POS.bottom;
    const labelStyle = { color: textMuted, fontSize: '11px', fontFamily: '"Space Mono", monospace' };

    const barOpts = { borderRadius: 4, borderWidth: 0, stacking };
    const lineOpts = {
      lineWidth: 2.5,
      step: cfg.lineStyle === 'step' ? ('left' as const) : undefined,
      marker: { enabled: cfg.showMarkers !== false, radius: 3.5 },
    };
    const areaOpts = {
      stacking,
      fillOpacity: 0.18,
      lineWidth: 2.5,
      marker: { enabled: cfg.showMarkers !== false, radius: 3.5, lineWidth: 1.5, fillColor: surfaceBg },
    };

    const options: Highcharts.Options = {
      chart: {
        type: type === 'histogram' ? undefined : type,
        backgroundColor: 'transparent',
        style: { fontFamily: '"Instrument Sans", sans-serif' },
        animation: { duration: 180 },
        spacing: [12, 12, 12, 8],
      },
      title: { text: undefined },
      credits: { enabled: false },
      accessibility: { enabled: false },
      colors: palette,
      xAxis: isAxisless
        ? undefined
        : {
            categories: ['scatter', 'bubble', 'histogram'].includes(type) ? undefined : categories,
            lineColor: axisLine,
            tickColor: axisLine,
            gridLineWidth: type === 'scatter' || type === 'bubble' ? (showGrid ? 1 : 0) : 0,
            gridLineColor: gridLine,
            gridLineDashStyle: 'Dash',
            labels: { style: labelStyle },
          },
      yAxis: isAxisless
        ? undefined
        : {
            categories: type === 'heatmap' ? (cfg.yCategories ?? []) : undefined,
            title: { text: undefined },
            gridLineColor: gridLine,
            gridLineWidth: showGrid ? 1 : 0,
            gridLineDashStyle: 'Dash',
            labels:
              type === 'heatmap'
                ? { style: labelStyle }
                : {
                    style: labelStyle,
                    formatter() {
                      return isNumericAxis
                        ? Number(this.value).toLocaleString('en-US')
                        : formatY(Number(this.value));
                    },
                  },
          },
      colorAxis:
        type === 'heatmap' || (type === 'treemap' && cfg.treemapColorMode === 'value')
          ? {
              minColor: isDark ? '#0B1C30' : '#DCE9FF',
              maxColor: palette[0],
              labels: { style: { color: textMuted, fontSize: '10px' } },
            }
          : undefined,
      legend: {
        enabled: cfg.showLegend,
        align: legendPos.align,
        verticalAlign: legendPos.verticalAlign,
        layout: legendPos.layout,
        itemStyle: { color: textPrimary, fontWeight: '500', fontSize: '12px', fontFamily: '"Instrument Sans", sans-serif' },
        itemHoverStyle: { color: palette[0] },
      },
      tooltip: {
        shared: ['column', 'bar', 'line', 'spline', 'area', 'areaspline'].includes(type),
        backgroundColor: isDark ? '#26364A' : '#213145',
        borderColor: axisLine,
        borderWidth: 1,
        borderRadius: 6,
        shadow: false,
        style: { color: isDark ? '#D3E4FE' : '#EAF1FF', fontSize: '12px', fontFamily: '"Instrument Sans", sans-serif' },
        valuePrefix: yFormat === 'currency_k' && !isNumericAxis && type !== 'heatmap' ? '$' : '',
        valueSuffix: yFormat === 'hours' ? ' hrs' : yFormat === 'percent' ? '%' : '',
        valueDecimals: yFormat === 'hours' || yFormat === 'percent' ? 1 : 0,
      },
      plotOptions: {
        series: {
          dataLabels: {
            enabled: showLabels,
            style: { color: textPrimary, textOutline: 'none', fontSize: '11px', fontWeight: '500' },
          },
        },
        column: barOpts,
        bar: barOpts,
        line: lineOpts,
        spline: lineOpts,
        area: areaOpts,
        areaspline: areaOpts,
        pie: {
          innerSize: `${cfg.pieInnerSize ?? 48}%`,
          borderWidth: 2,
          borderColor: surfaceBg,
          showInLegend: cfg.showLegend,
          dataLabels: {
            enabled: !compact && cfg.showDataLabels !== false,
            format: '{point.name}: {point.percentage:.1f}%',
            style: { color: textPrimary, textOutline: 'none', fontWeight: '500', fontSize: '11px', fontFamily: '"Instrument Sans", sans-serif' },
          },
        },
        scatter: { marker: { radius: 5 } },
        bubble: { minSize: '10', maxSize: '56', marker: { fillOpacity: 0.65, lineWidth: 1.5 } },
        boxplot: {
          fillColor: isDark ? '#1B2B3F' : '#EFF4FF',
          lineWidth: 1.5,
          medianWidth: 2.5,
          whiskerLength: '50%',
          whiskerWidth: 1.5,
        },
        heatmap: {
          borderWidth: 1,
          borderColor: surfaceBg,
          dataLabels: {
            enabled: cfg.showDataLabels !== false && !compact,
            color: textPrimary,
            style: { textOutline: 'none', fontSize: '11px', fontWeight: '600' },
          },
        },
        treemap: {
          layoutAlgorithm: 'squarified',
          dataLabels: {
            enabled: cfg.showDataLabels !== false,
            style: { color: textPrimary, textOutline: 'none', fontSize: '11px', fontWeight: '600' },
          },
        },
        histogram: {
          binsNumber: cfg.histogramBins ?? 10,
          pointPadding: 0.05,
          groupPadding: 0.05,
          borderWidth: 0,
          borderRadius: 2,
        },
      } as Highcharts.PlotOptions,
      series: this.buildSeries(cfg, type, categories, rawSeries, palette, surfaceBg),
    };

    this.chartInstance = hc.chart(container, options);
  }

  private resolveHcChartType(cfg: ChartConfig) {
    if (cfg.chartType === 'column' || cfg.chartType === 'bar') {
      return cfg.barOrientation === 'horizontal' ? 'bar' : 'column';
    }
    if (cfg.chartType === 'line' || cfg.chartType === 'spline') {
      return cfg.lineStyle === 'smooth' ? 'spline' : 'line';
    }
    if (cfg.chartType === 'area' || cfg.chartType === 'areaspline') {
      return cfg.areaSmooth === false ? 'area' : 'areaspline';
    }
    return cfg.chartType;
  }

  private buildSeries(
    cfg: ChartConfig,
    type: string,
    categories: string[],
    rawSeries: ChartSeries[],
    palette: string[],
    surfaceBg: string,
  ): Highcharts.SeriesOptionsType[] {
    if (type === 'pie') {
      const first = rawSeries[0];
      return [{
        type: 'pie',
        name: first?.name ?? 'Value',
        data: categories.map((name, idx) => ({ name, y: Number(first?.data[idx] ?? 0) })),
      }];
    }

    if (type === 'histogram') {
      const values = cfg.rawValues?.length ? cfg.rawValues : (rawSeries[0]?.data ?? []).map(Number);
      const out: Highcharts.SeriesOptionsType[] = [
        { id: 'raw-obs', type: 'scatter', name: 'Observations', data: values, visible: false, showInLegend: false },
        { type: 'histogram', name: rawSeries[0]?.name || 'Distribution', baseSeries: 'raw-obs', color: palette[0], zIndex: 1 } as Highcharts.SeriesOptionsType,
      ];
      if (cfg.showBellCurve) {
        out.push({ type: 'bellcurve', name: 'Bell curve', baseSeries: 'raw-obs', color: palette[1] ?? palette[0], fillOpacity: 0.12, zIndex: 2 } as Highcharts.SeriesOptionsType);
      }
      return out;
    }

    if (type === 'boxplot') {
      const out: Highcharts.SeriesOptionsType[] = [
        { type: 'boxplot', name: rawSeries[0]?.name || 'Distribution', color: palette[0], data: (rawSeries[0]?.data ?? []) as [number, number, number, number, number][] },
      ];
      if (cfg.showOutliers !== false && cfg.outliers?.length) {
        out.push({ type: 'scatter', name: 'Outliers', color: palette[2] ?? palette[1], data: cfg.outliers, marker: { radius: 4, symbol: 'circle' } });
      }
      return out;
    }

    if (type === 'heatmap') {
      return [{ type: 'heatmap', name: rawSeries[0]?.name || 'Value', data: (rawSeries[0]?.data ?? []) as [number, number, number][] } as Highcharts.SeriesOptionsType];
    }

    if (type === 'treemap') {
      const pts = ((rawSeries[0]?.data ?? []) as Record<string, unknown>[]).map((p, idx) => ({
        ...p,
        color: cfg.treemapColorMode === 'value' ? undefined : (p['color'] as string | undefined) ?? palette[idx % palette.length],
      }));
      return [{
        type: 'treemap',
        name: rawSeries[0]?.name || 'Items',
        layoutAlgorithm: 'squarified',
        allowTraversingTree: true,
        colorByPoint: cfg.treemapColorMode !== 'value',
        data: pts,
        levels: [{
          level: 1,
          dataLabels: { enabled: cfg.showDataLabels !== false, align: 'left', verticalAlign: 'top', style: { fontSize: '12px', fontWeight: 'bold' } },
          borderWidth: 2,
          borderColor: surfaceBg,
        }],
      } as Highcharts.SeriesOptionsType];
    }

    if (type === 'scatter') {
      return rawSeries.map((s, idx) =>
        s.type === 'line'
          ? { type: 'line', name: s.name, data: s.data as [number, number][], color: palette[(idx + 1) % palette.length], marker: { enabled: false }, enableMouseTracking: false, dashStyle: 'Dash' }
          : { type: 'scatter', name: s.name, data: s.data as [number, number][], color: palette[idx % palette.length] },
      );
    }

    if (type === 'bubble') {
      return rawSeries.map((s, idx) => ({
        type: 'bubble',
        name: s.name,
        data: s.data as Highcharts.PointOptionsObject[],
        color: palette[idx % palette.length],
      })) as Highcharts.SeriesOptionsType[];
    }

    return rawSeries.map((s, idx) => ({
      type: type as 'column' | 'bar' | 'line' | 'spline' | 'area' | 'areaspline',
      name: s.name,
      data: [...(s.data as number[])],
      color: palette[(idx + (type === 'areaspline' && rawSeries.length === 1 ? 1 : 0)) % palette.length],
    }));
  }
}
