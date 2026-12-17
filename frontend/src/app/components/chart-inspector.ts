import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import {
  AggregationFn,
  ChartConfig,
  ChartFamily,
  ChartType,
  ColorPaletteId,
  DatasetColumn,
  MetricColumnSpec,
  StackingMode,
} from '../models/sequelview.models';

export interface ChartInspectorChange {
  patch: Partial<ChartConfig>;
  rebuildSql: boolean;
  rederiveOnly?: boolean;
}

const CHART_FAMILIES: { family: ChartFamily; defaultType: ChartType; label: string; icon: string }[] = [
  { family: 'bar_column', defaultType: 'column', label: 'Bar / Col', icon: 'bar_chart' },
  { family: 'line', defaultType: 'line', label: 'Line', icon: 'show_chart' },
  { family: 'area', defaultType: 'areaspline', label: 'Area', icon: 'area_chart' },
  { family: 'pie', defaultType: 'pie', label: 'Pie', icon: 'pie_chart' },
  { family: 'scatter', defaultType: 'scatter', label: 'Scatter', icon: 'scatter_plot' },
  { family: 'histogram', defaultType: 'histogram', label: 'Histogram', icon: 'equalizer' },
  { family: 'boxplot', defaultType: 'boxplot', label: 'Box Plot', icon: 'candlestick_chart' },
  { family: 'heatmap', defaultType: 'heatmap', label: 'Heatmap', icon: 'grid_on' },
  { family: 'treemap', defaultType: 'treemap', label: 'Treemap', icon: 'dashboard' },
  { family: 'bubble', defaultType: 'bubble', label: 'Bubble', icon: 'bubble_chart' },
];

const COLOR_SETS: { id: ColorPaletteId; label: string; swatches: string[] }[] = [
  { id: 'cobalt', label: 'Cobalt Ledger', swatches: ['#0037B0', '#006591', '#7F2500'] },
  { id: 'ocean', label: 'Ocean Slate', swatches: ['#0284C7', '#0D9488', '#4F46E5'] },
  { id: 'amber', label: 'Amber Signal', swatches: ['#B45309', '#DC2626', '#0F766E'] },
  { id: 'aurora', label: 'Aurora Mint', swatches: ['#15803D', '#0369A1', '#7E22CE'] },
];

@Component({
  selector: 'app-chart-inspector',
  imports: [FormsModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col gap-gutter-md">
      <div class="grid grid-cols-2 gap-gutter-sm">
        <button type="button" (click)="runClicked.emit()" class="sv-btn-primary !px-gutter-md !py-gutter-xs">
          <mat-icon class="text-[16px]" aria-hidden="true">play_arrow</mat-icon>
          <span class="text-label-md uppercase tracking-wider">Run</span>
        </button>
        <button type="button" (click)="saveClicked.emit()" [disabled]="saving()" class="sv-btn-secondary !px-gutter-md !py-gutter-xs">
          <mat-icon class="text-[16px]" aria-hidden="true">save</mat-icon>
          <span class="text-label-md uppercase tracking-wider">Save</span>
        </button>
      </div>

      <div role="tablist" aria-label="Inspector sections" class="grid grid-cols-2 border-b border-light-outline-variant dark:border-dark-outline-variant">
        <button type="button" role="tab" [attr.aria-selected]="activeTab() === 'data'" (click)="activeTab.set('data')" [class]="tabClass('data')">
          <span class="text-label-lg uppercase tracking-wider">Data</span>
        </button>
        <button type="button" role="tab" [attr.aria-selected]="activeTab() === 'customize'" (click)="activeTab.set('customize')" [class]="tabClass('customize')">
          <span class="text-label-lg uppercase tracking-wider">Customize</span>
        </button>
      </div>

      @if (activeTab() === 'data') {
        <div role="tabpanel" class="flex flex-col gap-gutter-md">
          <div class="flex flex-col gap-gutter-xs">
            <span class="text-label-md">Chart Type</span>
            <div class="grid grid-cols-2 gap-1.5">
              @for (item of chartFamilies; track item.family) {
                <button type="button" (click)="selectFamily(item.family, item.defaultType)" [class]="familyBtnClass(activeFamily() === item.family)">
                  <mat-icon class="text-[16px] shrink-0" aria-hidden="true">{{ item.icon }}</mat-icon>
                  <span class="text-label-sm truncate">{{ item.label }}</span>
                </button>
              }
            </div>
          </div>

          <div class="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm">
            <span class="text-label-md">Pick the Data</span>

            @if (activeFamily() !== 'histogram') {
              <label class="flex flex-col gap-gutter-xs">
                <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{{ xAxisLabel() }}</span>
                <select [ngModel]="effectiveXColumn()" (ngModelChange)="onXColumnChange($event)" class="sv-input font-mono">
                  @for (col of xCandidateColumns(); track col.name) {
                    <option [value]="col.name">{{ col.name }} ({{ col.shortType }})</option>
                  }
                </select>
              </label>
            }

            @if (isTimeXSelected() && (activeFamily() === 'bar_column' || activeFamily() === 'line' || activeFamily() === 'area')) {
              <div class="grid grid-cols-2 gap-gutter-xs">
                <label class="flex flex-col gap-gutter-xs">
                  <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Date Grain</span>
                  <select [ngModel]="chart().timeGrain" (ngModelChange)="emitPatch({ timeGrain: $event }, true)" class="sv-input">
                    <option value="day">day</option>
                    <option value="week">week</option>
                    <option value="month">month</option>
                    <option value="year">year</option>
                  </select>
                </label>
                <label class="flex flex-col gap-gutter-xs">
                  <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Time Range</span>
                  <select [ngModel]="chart().timeRange" (ngModelChange)="emitPatch({ timeRange: $event }, true)" class="sv-input">
                    <option value="Last 14 days">Last 14 days</option>
                    <option value="Last 30 days">Last 30 days</option>
                    <option value="All time">All time</option>
                  </select>
                </label>
              </div>
            }

            <div class="flex flex-col gap-gutter-xs">
              <div class="flex items-center justify-between">
                <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{{ yAxisLabel() }}</span>
                @if (supportsMultipleY()) {
                  <button type="button" (click)="addYMetric()" class="text-label-sm text-light-primary dark:text-dark-primary hover:underline cursor-pointer">+ Add Y</button>
                }
              </div>
              @for (ym of effectiveYColumns(); track $index; let idx = $index) {
                <div class="flex items-center gap-1">
                  @if (usesAggregation()) {
                    <select [ngModel]="ym.agg" (ngModelChange)="updateYMetric(idx, { agg: $event })" aria-label="Aggregation function" class="sv-input !w-20 !px-1.5 font-mono">
                      <option value="SUM">SUM</option>
                      <option value="AVG">AVG</option>
                      <option value="COUNT">COUNT</option>
                      <option value="MIN">MIN</option>
                      <option value="MAX">MAX</option>
                    </select>
                  }
                  <select [ngModel]="ym.column" (ngModelChange)="updateYMetric(idx, { column: $event })" aria-label="Numeric column" class="sv-input flex-1 min-w-0 font-mono">
                    @if (ym.agg === 'COUNT' && usesAggregation()) {
                      <option value="*">*</option>
                    }
                    @for (nc of numericColumns(); track nc.name) {
                      <option [value]="nc.name">{{ nc.name }}</option>
                    }
                  </select>
                  @if (effectiveYColumns().length > 1) {
                    <button type="button" (click)="removeYMetric(idx)" aria-label="Remove metric" class="w-6 h-6 inline-flex items-center justify-center rounded text-light-on-surface-variant hover:text-light-error cursor-pointer">
                      <mat-icon class="text-[14px]">close</mat-icon>
                    </button>
                  }
                </div>
              }
            </div>

            @if (activeFamily() === 'bubble') {
              <label class="flex flex-col gap-gutter-xs">
                <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Bubble Size (Z)</span>
                <select [ngModel]="chart().zColumn || numericColumns()[0]?.name || ''" (ngModelChange)="emitPatch({ zColumn: $event }, true)" class="sv-input font-mono">
                  @for (nc of numericColumns(); track nc.name) {
                    <option [value]="nc.name">{{ nc.name }}</option>
                  }
                </select>
              </label>
            }

            @if (supportsSplitBy()) {
              <label class="flex flex-col gap-gutter-xs">
                <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{{ splitByLabel() }}</span>
                <select [ngModel]="chart().groupBy" (ngModelChange)="emitPatch({ groupBy: $event }, true)" class="sv-input font-mono">
                  @if (activeFamily() !== 'heatmap') {
                    <option value="">None</option>
                  }
                  @for (sc of categoricalColumns(); track sc.name) {
                    <option [value]="sc.name">{{ sc.name }}</option>
                  }
                </select>
              </label>
            }

            <label class="flex flex-col gap-gutter-xs">
              <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Sort</span>
              <select [ngModel]="chart().sortDirection ?? 'asc'" (ngModelChange)="emitPatch({ sortDirection: $event }, true)" class="sv-input">
                <option value="asc">Ascending</option>
                <option value="desc">Descending</option>
              </select>
            </label>
          </div>
        </div>
      } @else {
        <div role="tabpanel" class="flex flex-col gap-gutter-md">
          <div class="flex flex-col gap-gutter-sm pb-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant">
            <span class="text-label-md text-light-primary dark:text-dark-primary">{{ activeFamilyLabel() }} Options</span>

            @switch (activeFamily()) {
              @case ('bar_column') {
                <div class="grid grid-cols-2 gap-1">
                  <button type="button" (click)="emitPatch({ barOrientation: 'vertical', chartType: 'column' }, false)" [class]="pillBtnClass((chart().barOrientation ?? 'vertical') === 'vertical')">Vertical</button>
                  <button type="button" (click)="emitPatch({ barOrientation: 'horizontal', chartType: 'bar' }, false)" [class]="pillBtnClass(chart().barOrientation === 'horizontal')">Horizontal</button>
                </div>
                <label class="flex flex-col gap-gutter-xs">
                  <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Stacking</span>
                  <select [ngModel]="effectiveStacking()" (ngModelChange)="onStackingChange($event)" class="sv-input">
                    <option value="none">Side by side</option>
                    <option value="normal">Stacked</option>
                    <option value="percent">Stacked 100%</option>
                  </select>
                </label>
              }
              @case ('line') {
                <label class="flex flex-col gap-gutter-xs">
                  <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Line Style</span>
                  <select [ngModel]="chart().lineStyle ?? 'smooth'" (ngModelChange)="onLineStyleChange($event)" class="sv-input">
                    <option value="straight">Straight</option>
                    <option value="smooth">Smooth</option>
                    <option value="step">Step line</option>
                  </select>
                </label>
                <label class="flex items-center justify-between text-body-sm cursor-pointer">
                  <span>Show Dots</span>
                  <input type="checkbox" [ngModel]="chart().showMarkers !== false" (ngModelChange)="emitPatch({ showMarkers: $event }, false)" />
                </label>
              }
              @case ('area') {
                <label class="flex flex-col gap-gutter-xs">
                  <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Stacking</span>
                  <select [ngModel]="effectiveStacking()" (ngModelChange)="onStackingChange($event)" class="sv-input">
                    <option value="none">Overlapping</option>
                    <option value="normal">Stacked</option>
                    <option value="percent">Stacked 100%</option>
                  </select>
                </label>
                <div class="flex items-center justify-between text-body-sm">
                  <label class="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" [ngModel]="chart().areaSmooth !== false" (ngModelChange)="emitPatch({ areaSmooth: $event, chartType: $event ? 'areaspline' : 'area' }, false)" />
                    <span>Smooth edge</span>
                  </label>
                  <label class="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" [ngModel]="chart().showMarkers !== false" (ngModelChange)="emitPatch({ showMarkers: $event }, false)" />
                    <span>Dots</span>
                  </label>
                </div>
              }
              @case ('pie') {
                <label class="flex flex-col gap-gutter-xs">
                  <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Donut Hole ({{ chart().pieInnerSize ?? 48 }}%)</span>
                  <input type="range" min="0" max="75" step="4" [ngModel]="chart().pieInnerSize ?? 48" (ngModelChange)="emitPatch({ pieInnerSize: +$event }, false)" />
                </label>
              }
              @case ('scatter') {
                <label class="flex items-center justify-between text-body-sm cursor-pointer">
                  <span>Show Trend Line</span>
                  <input type="checkbox" [ngModel]="chart().showTrendLine ?? false" (ngModelChange)="emitPatch({ showTrendLine: $event }, false, true)" />
                </label>
              }
              @case ('histogram') {
                <label class="flex flex-col gap-gutter-xs">
                  <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Bins</span>
                  <input type="number" min="3" max="40" [ngModel]="chart().histogramBins ?? 10" (ngModelChange)="emitPatch({ histogramBins: +$event || 10 }, false)" class="sv-input font-mono" />
                </label>
                <label class="flex items-center justify-between text-body-sm cursor-pointer">
                  <span>Bell Curve Overlay</span>
                  <input type="checkbox" [ngModel]="chart().showBellCurve ?? false" (ngModelChange)="emitPatch({ showBellCurve: $event }, false)" />
                </label>
              }
              @case ('boxplot') {
                <label class="flex items-center justify-between text-body-sm cursor-pointer">
                  <span>Show Outlier Dots</span>
                  <input type="checkbox" [ngModel]="chart().showOutliers !== false" (ngModelChange)="emitPatch({ showOutliers: $event }, false)" />
                </label>
              }
              @case ('treemap') {
                <label class="flex flex-col gap-gutter-xs">
                  <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Color By</span>
                  <select [ngModel]="chart().treemapColorMode ?? 'category'" (ngModelChange)="emitPatch({ treemapColorMode: $event }, false)" class="sv-input">
                    <option value="category">Category</option>
                    <option value="value">Value</option>
                  </select>
                </label>
              }
            }
          </div>

          <div class="flex flex-col gap-gutter-sm">
            <span class="text-label-md">Change the Look</span>
            <label class="flex flex-col gap-gutter-xs">
              <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Title</span>
              <input type="text" [ngModel]="chart().title" (ngModelChange)="emitPatch({ title: $event || 'Untitled Chart' }, false)" class="sv-input-card" />
            </label>
            <label class="flex flex-col gap-gutter-xs">
              <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Subtitle</span>
              <input type="text" [ngModel]="chart().subtitle" (ngModelChange)="emitPatch({ subtitle: $event }, false)" class="sv-input-card" />
            </label>

            <div class="flex flex-col gap-gutter-xs">
              <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Color Set</span>
              <div class="grid grid-cols-2 gap-1.5">
                @for (cs of colorSets; track cs.id) {
                  <button
                    type="button"
                    (click)="emitPatch({ colorPalette: cs.id }, false)"
                    [class]="pillBtnClass((chart().colorPalette ?? 'cobalt') === cs.id) + ' flex items-center justify-between'"
                  >
                    <span class="truncate">{{ cs.label }}</span>
                    <span class="inline-flex gap-0.5 shrink-0">
                      @for (sw of cs.swatches; track sw) {
                        <span class="w-2.5 h-2.5 rounded-full" [style.background]="sw"></span>
                      }
                    </span>
                  </button>
                }
              </div>
            </div>

            <div class="grid grid-cols-2 gap-gutter-xs items-center">
              <label class="flex items-center gap-1.5 text-body-sm cursor-pointer">
                <input type="checkbox" [ngModel]="chart().showLegend" (ngModelChange)="emitPatch({ showLegend: $event }, false)" />
                <span>Show Legend</span>
              </label>
              <select [ngModel]="chart().legendPosition ?? 'bottom'" (ngModelChange)="emitPatch({ legendPosition: $event }, false)" [disabled]="!chart().showLegend" aria-label="Legend position" class="sv-input disabled:opacity-50">
                <option value="bottom">Bottom</option>
                <option value="top">Top</option>
                <option value="left">Left</option>
                <option value="right">Right</option>
              </select>
            </div>

            <div class="flex items-center justify-between text-body-sm">
              <label class="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" [ngModel]="chart().showDataLabels ?? false" (ngModelChange)="emitPatch({ showDataLabels: $event }, false)" />
                <span>Values on Chart</span>
              </label>
              <label class="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" [ngModel]="chart().showGridlines !== false" (ngModelChange)="emitPatch({ showGridlines: $event }, false)" />
                <span>Gridlines</span>
              </label>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class ChartInspectorComponent {
  readonly chart = input.required<ChartConfig>();
  readonly columns = input<DatasetColumn[]>([]);
  readonly saving = input<boolean>(false);

  readonly chartChange = output<ChartInspectorChange>();
  readonly runClicked = output<void>();
  readonly saveClicked = output<void>();

  readonly activeTab = signal<'data' | 'customize'>('data');
  readonly chartFamilies = CHART_FAMILIES;
  readonly colorSets = COLOR_SETS;

  readonly numericColumns = computed(() => this.columns().filter((c) => c.kind === 'num'));
  readonly categoricalColumns = computed(() =>
    this.columns().filter((c) => c.kind === 'str' || c.kind === 'uuid' || c.kind === 'time'),
  );
  readonly xCandidateColumns = computed(() => {
    const fam = this.activeFamily();
    if (fam === 'scatter' || fam === 'bubble') {
      const nums = this.numericColumns();
      return nums.length > 0 ? nums : this.columns();
    }
    return this.columns();
  });

  readonly activeFamily = computed<ChartFamily>(() => {
    const t = this.chart().chartType;
    if (t === 'column' || t === 'bar') return 'bar_column';
    if (t === 'line' || t === 'spline') return 'line';
    if (t === 'area' || t === 'areaspline') return 'area';
    return t as ChartFamily;
  });

  readonly activeFamilyLabel = computed(
    () => CHART_FAMILIES.find((f) => f.family === this.activeFamily())?.label ?? 'Chart',
  );

  effectiveXColumn(): string {
    const c = this.chart();
    const candidates = this.xCandidateColumns();
    if (c.xColumn && candidates.some((col) => col.name === c.xColumn)) return c.xColumn;
    if (c.timeColumn && candidates.some((col) => col.name === c.timeColumn)) return c.timeColumn;
    return candidates[0]?.name ?? '';
  }

  isTimeXSelected(): boolean {
    const x = this.effectiveXColumn();
    return this.columns().some((c) => c.name === x && c.kind === 'time');
  }

  effectiveYColumns(): MetricColumnSpec[] {
    const c = this.chart();
    if (c.yColumns && c.yColumns.length > 0) return c.yColumns;
    const m = c.metric.match(/^(SUM|AVG|COUNT|MIN|MAX)\(\s*([^)]+)\s*\)$/i);
    if (m) return [{ agg: m[1].toUpperCase() as AggregationFn, column: m[2].trim() }];
    const firstNum = this.numericColumns()[0]?.name;
    return firstNum ? [{ agg: 'SUM', column: firstNum }] : [{ agg: 'COUNT', column: '*' }];
  }

  effectiveStacking(): StackingMode {
    const c = this.chart();
    return c.stackingMode ?? (c.stacked ? 'normal' : 'none');
  }

  xAxisLabel(): string {
    const fam = this.activeFamily();
    if (fam === 'pie') return 'Slice Category';
    if (fam === 'scatter' || fam === 'bubble') return 'X Axis (Number)';
    if (fam === 'heatmap') return 'X Category';
    if (fam === 'treemap') return 'Category';
    return 'X Axis';
  }

  yAxisLabel(): string {
    const fam = this.activeFamily();
    if (fam === 'scatter' || fam === 'bubble') return 'Y Axis (Number)';
    if (fam === 'histogram' || fam === 'boxplot') return 'Number Column';
    return 'Y Axis (Metrics)';
  }

  splitByLabel(): string {
    const fam = this.activeFamily();
    if (fam === 'heatmap') return 'Y Category';
    if (fam === 'treemap') return 'Sub-Category (Optional)';
    return 'Split By';
  }

  usesAggregation(): boolean {
    return !['scatter', 'bubble', 'histogram', 'boxplot'].includes(this.activeFamily());
  }

  supportsMultipleY(): boolean {
    return ['bar_column', 'line', 'area'].includes(this.activeFamily());
  }

  supportsSplitBy(): boolean {
    return !['pie', 'histogram', 'boxplot'].includes(this.activeFamily());
  }

  selectFamily(family: ChartFamily, defaultType: ChartType): void {
    const c = this.chart();
    const nums = this.numericColumns();
    const cats = this.categoricalColumns();
    const patch: Partial<ChartConfig> = { chartType: defaultType };

    if (family === 'bar_column') patch.chartType = c.barOrientation === 'horizontal' ? 'bar' : 'column';
    else if (family === 'line') patch.chartType = c.lineStyle === 'straight' || c.lineStyle === 'step' ? 'line' : 'spline';
    else if (family === 'area') patch.chartType = c.areaSmooth === false ? 'area' : 'areaspline';

    if ((family === 'scatter' || family === 'bubble') && nums.length > 0) {
      if (!nums.some((n) => n.name === c.xColumn)) patch.xColumn = nums[0].name;
      if (family === 'bubble' && !c.zColumn) patch.zColumn = nums[Math.min(2, nums.length - 1)].name;
    } else if (family === 'heatmap') {
      const strCols = cats.filter((col) => col.kind !== 'time');
      if (!c.xColumn && strCols[0]) patch.xColumn = strCols[0].name;
      if (!c.groupBy && (strCols[1] || cats[0])) patch.groupBy = (strCols[1] ?? cats[0]).name;
    } else if (family === 'boxplot' || family === 'treemap' || family === 'pie') {
      const strCol = cats.find((col) => col.kind === 'str') ?? cats[0];
      if (strCol && (!c.xColumn || this.columns().find((x) => x.name === c.xColumn)?.kind === 'num')) {
        patch.xColumn = strCol.name;
      }
    }
    this.emitPatch(patch, true);
  }

  onXColumnChange(colName: string): void {
    const isTime = this.columns().some((c) => c.name === colName && c.kind === 'time');
    this.emitPatch({ xColumn: colName, timeColumn: isTime ? colName : this.chart().timeColumn }, true);
  }

  addYMetric(): void {
    const current = this.effectiveYColumns();
    const nums = this.numericColumns();
    const nextCol = nums[current.length % Math.max(1, nums.length)]?.name ?? '*';
    this.emitPatch({ yColumns: [...current, { agg: nextCol === '*' ? 'COUNT' : 'AVG', column: nextCol }] }, true);
  }

  updateYMetric(index: number, partial: Partial<MetricColumnSpec>): void {
    this.applyYMetrics(this.effectiveYColumns().map((item, i) => (i === index ? { ...item, ...partial } : item)));
  }

  removeYMetric(index: number): void {
    const list = this.effectiveYColumns().filter((_, i) => i !== index);
    if (list.length > 0) this.applyYMetrics(list);
  }

  onStackingChange(mode: StackingMode): void {
    this.emitPatch({ stackingMode: mode, stacked: mode !== 'none' }, false);
  }

  onLineStyleChange(style: 'straight' | 'smooth' | 'step'): void {
    this.emitPatch({ lineStyle: style, chartType: style === 'smooth' ? 'spline' : 'line' }, false);
  }

  emitPatch(patch: Partial<ChartConfig>, rebuildSql: boolean, rederiveOnly = false): void {
    this.chartChange.emit({ patch, rebuildSql, rederiveOnly });
  }

  tabClass(tab: 'data' | 'customize'): string {
    return this.activeTab() === tab
      ? 'pb-gutter-sm border-b-2 border-light-primary dark:border-dark-primary text-light-primary dark:text-dark-primary font-body cursor-pointer'
      : 'pb-gutter-sm border-b-2 border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface font-body cursor-pointer';
  }

  familyBtnClass(active: boolean): string {
    return active
      ? 'flex items-center gap-1.5 px-2 py-1.5 rounded border border-light-primary dark:border-dark-primary bg-light-surface-container-low dark:bg-dark-surface-container text-light-primary dark:text-dark-primary text-left cursor-pointer'
      : 'flex items-center gap-1.5 px-2 py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-light-primary text-left cursor-pointer';
  }

  pillBtnClass(active: boolean): string {
    return active
      ? 'px-2 py-1 rounded border border-light-primary dark:border-dark-primary bg-light-surface-container-low dark:bg-dark-surface-container text-light-primary dark:text-dark-primary text-label-sm cursor-pointer'
      : 'px-2 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant text-label-sm cursor-pointer';
  }

  private applyYMetrics(list: MetricColumnSpec[]): void {
    const primary = list[0];
    const metric =
      primary.agg === 'COUNT' && primary.column === '*' ? 'COUNT(*)' : `${primary.agg}(${primary.column})`;
    this.emitPatch({ yColumns: list, metric }, true);
  }
}
