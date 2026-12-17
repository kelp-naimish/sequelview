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
  ChartType,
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

let modulesLoadedPromise: Promise<void> | null = null;

async function ensureHighchartsModules(): Promise<void> {
  if (!modulesLoadedPromise) {
    modulesLoadedPromise = Promise.all([
      import('highcharts/highcharts-more'),
      import('highcharts/modules/heatmap'),
      import('highcharts/modules/treemap'),
      import('highcharts/modules/histogram-bellcurve'),
    ])
      .then((mods) => {
        const hc =
          (Highcharts as unknown as { default?: typeof Highcharts }).default ??
          Highcharts;
        for (const m of mods) {
          const maybeFn = (m as unknown as { default?: unknown }).default ?? m;
          if (typeof maybeFn === 'function') {
            (maybeFn as (h: typeof Highcharts) => void)(hc);
          }
        }
      })
      .catch(() => undefined);
  }
  return modulesLoadedPromise;
}

@Component({
  selector: 'app-chart-canvas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      #chartHost
      class="w-full"
      [class.h-56]="compact()"
      [class.h-85]="!compact()"
      role="img"
      [attr.aria-label]="resolvedAriaLabel()"
    ></div>
  `,
})
export class ChartCanvas {
  readonly config = input<ChartConfig | null>(null);
  readonly chartType = input<ChartType>('column');
  readonly categories = input<string[]>([]);
  readonly series = input<ChartSeries[]>([]);
  readonly showLegend = input<boolean>(true);
  readonly stacked = input<boolean>(false);
  readonly yAxisFormat = input<'currency_k' | 'hours' | 'percent' | 'count'>('currency_k');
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

      // Track fallback inputs too
      const fallbackType = this.chartType();
      const fallbackCats = this.categories();
      const fallbackSeries = this.series();
      const fallbackLegend = this.showLegend();
      const fallbackStacked = this.stacked();
      const fallbackYFormat = this.yAxisFormat();

      if (!isPlatformBrowser(this.platformId) || !host) {
        return;
      }

      const merged = this.mergeConfig(cfg, {
        chartType: fallbackType,
        categories: fallbackCats,
        series: fallbackSeries,
        showLegend: fallbackLegend,
        stacked: fallbackStacked,
        yAxisFormat: fallbackYFormat,
      });

      const seq = ++this.renderSeq;
      const needsExtraModule = ['boxplot', 'bubble', 'heatmap', 'treemap', 'histogram'].includes(
        merged.chartType,
      );

      if (needsExtraModule) {
        void ensureHighchartsModules().then(() => {
          if (seq !== this.renderSeq) return;
          this.renderChart(host, merged, isDark, compact);
        });
      } else {
        this.renderChart(host, merged, isDark, compact);
      }

      if (!this.resizeObserver && typeof ResizeObserver !== 'undefined') {
        this.resizeObserver = new ResizeObserver(() => {
          this.chartInstance?.reflow();
        });
        this.resizeObserver.observe(host);
      }
    });

    this.destroyRef.onDestroy(() => {
      this.renderSeq++;
      this.resizeObserver?.disconnect();
      this.resizeObserver = null;
      this.chartInstance?.destroy();
      this.chartInstance = null;
    });
  }

  resolvedAriaLabel(): string {
    return this.config()?.title || this.ariaLabel();
  }

  private mergeConfig(
    cfg: ChartConfig | null,
    fallback: {
      chartType: ChartType;
      categories: string[];
      series: ChartSeries[];
      showLegend: boolean;
      stacked: boolean;
      yAxisFormat: 'currency_k' | 'hours' | 'percent' | 'count';
    },
  ): ChartConfig {
    if (cfg) return cfg;
    return {
      id: 'inline',
      title: this.ariaLabel(),
      subtitle: '',
      chartType: fallback.chartType,
      colSpan: 8,
      datasetId: '',
      tableName: '',
      timeColumn: '',
      timeGrain: 'day',
      timeRange: 'Last 14 days',
      metric: '',
      groupBy: '',
      rowLimit: 1000,
      showLegend: fallback.showLegend,
      stacked: fallback.stacked,
      yAxisFormat: fallback.yAxisFormat,
      sqlQuery: '',
      categories: fallback.categories,
      series: fallback.series,
    };
  }

  private renderChart(
    container: HTMLDivElement,
    cfg: ChartConfig,
    isDark: boolean,
    compact: boolean,
  ): void {
    const hc =
      (Highcharts as unknown as { default?: typeof Highcharts }).default ?? Highcharts;

    if (this.chartInstance) {
      this.chartInstance.destroy();
      this.chartInstance = null;
    }

    const paletteEntry = PALETTES[cfg.colorPalette ?? 'cobalt'] ?? PALETTES.cobalt;
    const palette = isDark ? paletteEntry.dark : paletteEntry.light;

    const textPrimary = isDark ? '#D3E4FE' : '#0B1C30';
    const textMuted = isDark ? '#C4C5D7' : '#434655';
    const axisLine = isDark ? '#434655' : '#C4C5D7';
    const gridLine = isDark ? '#1B2B3F' : '#E0E1F4';
    const surfaceBg = isDark ? '#0B1C30' : '#FFFFFF';
    const tooltipBg = isDark ? '#26364A' : '#213145';
    const tooltipText = isDark ? '#D3E4FE' : '#EAF1FF';

    const resolvedType = this.resolveHcChartType(cfg);
    const stackingMode =
      cfg.stackingMode && cfg.stackingMode !== 'none'
        ? cfg.stackingMode
        : cfg.stacked
          ? 'normal'
          : undefined;

    const yFormat = cfg.yAxisFormat ?? 'currency_k';
    const formatYAxis = (val: number): string => {
      if (yFormat === 'hours') return `${Math.round(val * 10) / 10}h`;
      if (yFormat === 'percent') return `${Math.round(val)}%`;
      if (yFormat === 'count') return `${Math.round(val).toLocaleString('en-US')}`;
      if (val === 0) return '$0';
      if (Math.abs(val) >= 1000) return `$${Math.round(val / 1000)}k`;
      return `$${Math.round(val)}`;
    };

    const categories = cfg.categories ?? [];
    const rawSeries = cfg.series ?? [];
    const showDataLabels = Boolean(cfg.showDataLabels) && !compact;
    const marginPad = cfg.axisMargin ?? 12;
    const showGrid = cfg.showGridlines !== false;

    const hcSeries = this.buildSeries(cfg, resolvedType, categories, rawSeries, palette, isDark);

    const legendConfig = this.buildLegendOptions(
      cfg.showLegend,
      cfg.legendPosition ?? 'bottom',
      textPrimary,
      palette[0],
    );

    const isAxisless = resolvedType === 'pie' || resolvedType === 'treemap';

    const options: Highcharts.Options = {
      chart: {
        type: resolvedType === 'histogram' ? undefined : resolvedType,
        backgroundColor: 'transparent',
        style: { fontFamily: '"Instrument Sans", sans-serif' },
        animation: { duration: 180 },
        spacingTop: marginPad,
        spacingBottom: marginPad,
        spacingLeft: Math.max(4, marginPad - 4),
        spacingRight: marginPad,
      },
      title: { text: undefined },
      credits: { enabled: false },
      accessibility: { enabled: false },
      colors: palette,
      xAxis: isAxisless
        ? undefined
        : {
            categories:
              resolvedType === 'scatter' ||
              resolvedType === 'bubble' ||
              resolvedType === 'histogram'
                ? undefined
                : categories,
            title: {
              text: cfg.xAxisTitle || undefined,
              margin: Math.max(6, marginPad),
              style: { color: textMuted, fontSize: '11px', fontWeight: '500' },
            },
            lineColor: axisLine,
            tickColor: axisLine,
            gridLineWidth: resolvedType === 'scatter' || resolvedType === 'bubble' ? (showGrid ? 1 : 0) : 0,
            gridLineColor: gridLine,
            gridLineDashStyle: 'Dash',
            labels: {
              style: {
                color: textMuted,
                fontSize: '11px',
                fontFamily: '"Space Mono", monospace',
              },
            },
          },
      yAxis: isAxisless
        ? undefined
        : {
            categories: resolvedType === 'heatmap' ? (cfg.yCategories ?? []) : undefined,
            title: {
              text: cfg.yAxisTitle || undefined,
              margin: Math.max(6, marginPad),
              style: { color: textMuted, fontSize: '11px', fontWeight: '500' },
            },
            gridLineColor: gridLine,
            gridLineWidth: showGrid ? 1 : 0,
            gridLineDashStyle: 'Dash',
            labels:
              resolvedType === 'heatmap'
                ? {
                    style: {
                      color: textMuted,
                      fontSize: '11px',
                      fontFamily: '"Space Mono", monospace',
                    },
                  }
                : {
                    style: {
                      color: textMuted,
                      fontSize: '11px',
                      fontFamily: '"Space Mono", monospace',
                    },
                    formatter() {
                      if (
                        resolvedType === 'histogram' ||
                        resolvedType === 'scatter' ||
                        resolvedType === 'bubble' ||
                        resolvedType === 'boxplot'
                      ) {
                        return Number(this.value).toLocaleString('en-US');
                      }
                      return formatYAxis(Number(this.value));
                    },
                  },
          },
      colorAxis:
        resolvedType === 'heatmap' ||
        (resolvedType === 'treemap' && cfg.treemapColorMode === 'value')
          ? {
              minColor: cfg.heatmapLowColor || (isDark ? '#0B1C30' : '#DCE9FF'),
              maxColor: cfg.heatmapHighColor || palette[0],
              labels: { style: { color: textMuted, fontSize: '10px' } },
            }
          : undefined,
      legend: legendConfig,
      tooltip: {
        shared:
          resolvedType === 'column' ||
          resolvedType === 'bar' ||
          resolvedType === 'line' ||
          resolvedType === 'spline' ||
          resolvedType === 'area' ||
          resolvedType === 'areaspline',
        backgroundColor: tooltipBg,
        borderColor: axisLine,
        borderWidth: 1,
        borderRadius: 6,
        shadow: false,
        style: {
          color: tooltipText,
          fontSize: '12px',
          fontFamily: '"Instrument Sans", sans-serif',
        },
        valuePrefix:
          cfg.tooltipPrefix !== undefined && cfg.tooltipPrefix !== ''
            ? cfg.tooltipPrefix
            : yFormat === 'currency_k' &&
                !['histogram', 'scatter', 'bubble', 'heatmap', 'boxplot'].includes(resolvedType)
              ? '$'
              : '',
        valueSuffix:
          cfg.tooltipSuffix !== undefined && cfg.tooltipSuffix !== ''
            ? cfg.tooltipSuffix
            : yFormat === 'hours'
              ? ' hrs'
              : yFormat === 'percent'
                ? '%'
                : '',
        valueDecimals: yFormat === 'hours' || yFormat === 'percent' ? 1 : 0,
      },
      plotOptions: {
        series: {
          dataLabels: {
            enabled: showDataLabels,
            style: {
              color: textPrimary,
              textOutline: 'none',
              fontSize: '11px',
              fontWeight: '500',
            },
          },
        },
        column: {
          borderRadius: cfg.barBorderRadius ?? 4,
          borderWidth: 0,
          pointWidth: cfg.barWidth && cfg.barWidth > 0 ? cfg.barWidth : undefined,
          stacking: stackingMode,
        },
        bar: {
          borderRadius: cfg.barBorderRadius ?? 4,
          borderWidth: 0,
          pointWidth: cfg.barWidth && cfg.barWidth > 0 ? cfg.barWidth : undefined,
          stacking: stackingMode,
        },
        line: {
          lineWidth: cfg.lineWidth ?? 2.5,
          dashStyle: cfg.lineDashed ? 'Dash' : 'Solid',
          step: cfg.lineStyle === 'step' ? 'left' : undefined,
          marker: {
            enabled: cfg.showMarkers !== false,
            radius: 3.5,
          },
        },
        spline: {
          lineWidth: cfg.lineWidth ?? 2.5,
          dashStyle: cfg.lineDashed ? 'Dash' : 'Solid',
          marker: {
            enabled: cfg.showMarkers !== false,
            radius: 3.5,
          },
        },
        area: {
          stacking: stackingMode,
          fillOpacity: cfg.fillOpacity ?? 0.18,
          lineWidth: cfg.lineWidth ?? 2,
          marker: {
            enabled: cfg.showMarkers !== false,
            radius: 3,
            lineWidth: 1.5,
            fillColor: surfaceBg,
          },
        },
        areaspline: {
          stacking: stackingMode,
          fillOpacity: cfg.fillOpacity ?? 0.18,
          lineWidth: cfg.lineWidth ?? 2.5,
          marker: {
            enabled: cfg.showMarkers !== false,
            radius: 3.5,
            lineWidth: 2,
            fillColor: surfaceBg,
          },
        },
        pie: {
          innerSize: `${cfg.pieInnerSize ?? 48}%`,
          startAngle: cfg.pieStartAngle ?? 0,
          borderWidth: cfg.pieSliceGap ?? 2,
          borderColor: surfaceBg,
          showInLegend: cfg.showLegend,
          dataLabels: {
            enabled: !compact && cfg.showDataLabels !== false,
            format: this.pieFormatString(cfg.pieLabelFormat ?? 'name_percent'),
            style: {
              color: textPrimary,
              textOutline: 'none',
              fontWeight: '500',
              fontSize: '11px',
              fontFamily: '"Instrument Sans", sans-serif',
            },
          },
        },
        scatter: {
          marker: {
            radius: cfg.scatterDotSize ?? 5,
            symbol: cfg.scatterDotShape ?? 'circle',
          },
        },
        bubble: {
          minSize: `${cfg.bubbleMinSize ?? 10}`,
          maxSize: `${cfg.bubbleMaxSize ?? 56}`,
          marker: {
            fillOpacity: cfg.bubbleOpacity ?? 0.65,
            lineWidth: 1.5,
          },
        },
        boxplot: {
          fillColor: cfg.boxColor || (isDark ? '#1B2B3F' : '#EFF4FF'),
          lineWidth: 1.5,
          medianWidth: 2.5,
          stemDashStyle: cfg.whiskerStyle === 'dash' ? 'Dash' : 'Solid',
          whiskerLength: '50%',
          whiskerWidth: 1.5,
        },
        heatmap: {
          borderWidth: cfg.heatmapBorderWidth ?? 1,
          borderColor: surfaceBg,
          dataLabels: {
            enabled: cfg.showDataLabels !== false && !compact,
            color: textPrimary,
            style: { textOutline: 'none', fontSize: '11px', fontWeight: '600' },
          },
        },
        treemap: {
          layoutAlgorithm: cfg.treemapLayout ?? 'squarified',
          dataLabels: {
            enabled: cfg.showDataLabels !== false,
            style: {
              color: textPrimary,
              textOutline: 'none',
              fontSize: '11px',
              fontWeight: '600',
            },
          },
        },
        histogram: {
          binsNumber: cfg.histogramBins ?? 10,
          pointPadding: cfg.histogramGap ?? 0.05,
          groupPadding: cfg.histogramGap ?? 0.05,
          borderWidth: 0,
          borderRadius: 2,
        },
      } as Highcharts.PlotOptions,
      series: hcSeries,
    };

    this.chartInstance = hc.chart(container, options);
  }

  private resolveHcChartType(cfg: ChartConfig):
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
    | 'bubble' {
    if (cfg.chartType === 'column' || cfg.chartType === 'bar') {
      return cfg.barOrientation === 'horizontal' ? 'bar' : 'column';
    }
    if (cfg.chartType === 'line' || cfg.chartType === 'spline') {
      return cfg.lineStyle === 'smooth' ? 'spline' : 'line';
    }
    if (cfg.chartType === 'area' || cfg.chartType === 'areaspline') {
      return cfg.areaSmooth === false ? 'area' : 'areaspline';
    }
    if (cfg.chartType === 'progress') {
      return 'column';
    }
    return cfg.chartType;
  }

  private buildSeries(
    cfg: ChartConfig,
    resolvedType: string,
    categories: string[],
    rawSeries: ChartSeries[],
    palette: string[],
    isDark: boolean,
  ): Highcharts.SeriesOptionsType[] {
    if (resolvedType === 'pie') {
      const first = rawSeries[0];
      const pieData = categories.map((name, idx) => ({
        name,
        y: Number(first?.data[idx] ?? 0),
      }));
      return [{ type: 'pie', name: first?.name ?? 'Value', data: pieData }];
    }

    if (resolvedType === 'histogram') {
      const values =
        cfg.rawValues && cfg.rawValues.length > 0
          ? cfg.rawValues
          : (rawSeries[0]?.data ?? []).map((v) => Number(v));

      const out: Highcharts.SeriesOptionsType[] = [
        {
          id: 'raw-observations',
          type: 'scatter',
          name: 'Observations',
          data: values,
          visible: false,
          showInLegend: false,
        },
        {
          type: 'histogram',
          name: rawSeries[0]?.name || 'Distribution',
          baseSeries: 'raw-observations',
          color: palette[0],
          zIndex: 1,
        } as Highcharts.SeriesOptionsType,
      ];

      if (cfg.showBellCurve) {
        out.push({
          type: 'bellcurve',
          name: 'Bell curve',
          baseSeries: 'raw-observations',
          color: palette[1] ?? palette[0],
          fillOpacity: 0.12,
          zIndex: 2,
        } as Highcharts.SeriesOptionsType);
      }
      return out;
    }

    if (resolvedType === 'boxplot') {
      const boxSeries: Highcharts.SeriesOptionsType[] = [
        {
          type: 'boxplot',
          name: rawSeries[0]?.name || 'Distribution',
          color: cfg.boxColor || palette[0],
          data: (rawSeries[0]?.data ?? []) as [number, number, number, number, number][],
        },
      ];
      if (cfg.showOutliers !== false && cfg.outliers && cfg.outliers.length > 0) {
        boxSeries.push({
          type: 'scatter',
          name: 'Outliers',
          color: palette[2] ?? palette[1],
          data: cfg.outliers,
          marker: { radius: 4, symbol: 'circle' },
        });
      }
      return boxSeries;
    }

    if (resolvedType === 'heatmap') {
      return [
        {
          type: 'heatmap',
          name: rawSeries[0]?.name || 'Value',
          data: (rawSeries[0]?.data ?? []) as [number, number, number][],
        } as Highcharts.SeriesOptionsType,
      ];
    }

    if (resolvedType === 'treemap') {
      const pts = ((rawSeries[0]?.data ?? []) as Record<string, unknown>[]).map((p, idx) => ({
        ...p,
        color:
          cfg.treemapColorMode === 'value'
            ? undefined
            : (p['color'] as string | undefined) ?? palette[idx % palette.length],
      }));
      return [
        {
          type: 'treemap',
          name: rawSeries[0]?.name || 'Items',
          layoutAlgorithm: cfg.treemapLayout ?? 'squarified',
          allowTraversingTree: true,
          colorByPoint: cfg.treemapColorMode !== 'value',
          data: pts,
          levels: [
            {
              level: 1,
              dataLabels: {
                enabled: cfg.showDataLabels !== false,
                align: 'left',
                verticalAlign: 'top',
                style: { fontSize: '12px', fontWeight: 'bold' },
              },
              borderWidth: 2,
              borderColor: isDark ? '#0B1C30' : '#FFFFFF',
            },
          ],
        } as Highcharts.SeriesOptionsType,
      ];
    }

    if (resolvedType === 'scatter') {
      return rawSeries.map((s, idx) => {
        if (s.type === 'line') {
          return {
            type: 'line',
            name: s.name,
            data: s.data as [number, number][],
            color: palette[(idx + 1) % palette.length],
            marker: { enabled: false },
            enableMouseTracking: false,
            dashStyle: 'Dash',
          };
        }
        return {
          type: 'scatter',
          name: s.name,
          data: s.data as [number, number][],
          color: palette[idx % palette.length],
        };
      });
    }

    if (resolvedType === 'bubble') {
      return rawSeries.map((s, idx) => ({
        type: 'bubble',
        name: s.name,
        data: s.data as Highcharts.PointOptionsObject[],
        color: palette[idx % palette.length],
      })) as Highcharts.SeriesOptionsType[];
    }

    return rawSeries.map((s, idx) => ({
      type: resolvedType as 'column' | 'bar' | 'line' | 'spline' | 'area' | 'areaspline',
      name: s.name,
      data: [...(s.data as number[])],
      color:
        palette[
          (idx + (resolvedType === 'areaspline' && rawSeries.length === 1 ? 1 : 0)) %
            palette.length
        ],
    }));
  }

  private buildLegendOptions(
    enabled: boolean,
    position: LegendPosition,
    textPrimary: string,
    hoverColor: string,
  ): Highcharts.LegendOptions {
    const posMap: Record<
      LegendPosition,
      { align: Highcharts.AlignValue; verticalAlign: Highcharts.VerticalAlignValue; layout: Highcharts.OptionsLayoutValue }
    > = {
      top: { align: 'center', verticalAlign: 'top', layout: 'horizontal' },
      bottom: { align: 'center', verticalAlign: 'bottom', layout: 'horizontal' },
      left: { align: 'left', verticalAlign: 'middle', layout: 'vertical' },
      right: { align: 'right', verticalAlign: 'middle', layout: 'vertical' },
    };
    const pos = posMap[position] ?? posMap.bottom;
    return {
      enabled,
      align: pos.align,
      verticalAlign: pos.verticalAlign,
      layout: pos.layout,
      itemStyle: {
        color: textPrimary,
        fontWeight: '500',
        fontSize: '12px',
        fontFamily: '"Instrument Sans", sans-serif',
      },
      itemHoverStyle: { color: hoverColor },
    };
  }

  private pieFormatString(format: NonNullable<ChartConfig['pieLabelFormat']>): string {
    if (format === 'name') return '{point.name}';
    if (format === 'percent') return '{point.percentage:.1f}%';
    if (format === 'value') return '{point.y:,.0f}';
    return '{point.name}: {point.percentage:.1f}%';
  }
}
