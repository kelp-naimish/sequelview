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
  LegendPosition,
  MetricColumnSpec,
  StackingMode,
  TimeGrain,
  TimeRange,
} from '../models/sequelview.models';

export interface ChartInspectorChange {
  patch: Partial<ChartConfig>;
  rebuildSql: boolean;
  rederiveOnly?: boolean;
}

const CHART_FAMILIES: {
  family: ChartFamily;
  defaultType: ChartType;
  label: string;
  icon: string;
}[] = [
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
        <button
          type="button"
          (click)="runClicked.emit()"
          class="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary mui-elevation-2 hover:bg-light-primary-container transition-colors duration-100 cursor-pointer"
        >
          <mat-icon class="text-[16px]" aria-hidden="true">play_arrow</mat-icon>
          <span class="text-label-md uppercase tracking-wider">Run</span>
        </button>
        <button
          type="button"
          (click)="saveClicked.emit()"
          [disabled]="saving()"
          class="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-primary dark:text-dark-primary border border-light-primary/40 dark:border-dark-primary/40 hover:bg-light-surface-container-low disabled:opacity-50 transition-colors duration-100 cursor-pointer"
        >
          <mat-icon class="text-[16px]" aria-hidden="true">save</mat-icon>
          <span class="text-label-md uppercase tracking-wider">Save</span>
        </button>
      </div>

      <!-- Tabs -->
      <div role="tablist" aria-label="Inspector sections" class="grid grid-cols-2 border-b border-light-outline-variant dark:border-dark-outline-variant">
        <button
          type="button"
          role="tab"
          [attr.aria-selected]="activeTab() === 'data'"
          (click)="activeTab.set('data')"
          [class]="tabClass('data')"
        >
          <span class="text-label-lg uppercase tracking-wider">Data</span>
        </button>
        <button
          type="button"
          role="tab"
          [attr.aria-selected]="activeTab() === 'customize'"
          (click)="activeTab.set('customize')"
          [class]="tabClass('customize')"
        >
          <span class="text-label-lg uppercase tracking-wider">Customize</span>
        </button>
      </div>

      @if (activeTab() === 'data') {
        <div role="tabpanel" class="flex flex-col gap-gutter-md">
          <!-- 10 Chart Types -->
          <div class="flex flex-col gap-gutter-xs">
            <span class="text-label-md text-light-on-surface dark:text-dark-on-surface">Chart Type</span>
            <div class="grid grid-cols-2 gap-1.5">
              @for (item of chartFamilies; track item.family) {
                <button
                  type="button"
                  (click)="selectFamily(item.family, item.defaultType)"
                  [class]="
                    activeFamily() === item.family
                      ? 'flex items-center gap-1.5 px-2 py-1.5 rounded border border-light-primary dark:border-dark-primary bg-light-surface-container-low dark:bg-dark-surface-container text-light-primary dark:text-dark-primary text-left cursor-pointer'
                      : 'flex items-center gap-1.5 px-2 py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-light-primary text-left cursor-pointer'
                  "
                >
                  <mat-icon class="text-[16px] shrink-0" aria-hidden="true">{{ item.icon }}</mat-icon>
                  <span class="text-label-sm truncate">{{ item.label }}</span>
                </button>
              }
            </div>
          </div>

          <!-- Pick the Data -->
          <div class="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm">
            <span class="text-label-md text-light-on-surface dark:text-dark-on-surface">Pick the Data</span>

            @if (activeFamily() !== 'histogram') {
              <label class="flex flex-col gap-gutter-xs">
                <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {{ xAxisLabel() }}
                </span>
                <select
                  [ngModel]="effectiveXColumn()"
                  (ngModelChange)="onXColumnChange($event)"
                  class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-sm py-gutter-xs text-body-sm font-mono focus:border-light-primary focus:outline-none"
                >
                  @for (col of xCandidateColumns(); track col.name) {
                    <option [value]="col.name" class="bg-light-surface-container-lowest dark:bg-dark-surface-container-low">
                      {{ col.name }} ({{ col.shortType }})
                    </option>
                  }
                </select>
              </label>
            }

            @if (isTimeXSelected() && (activeFamily() === 'bar_column' || activeFamily() === 'line' || activeFamily() === 'area')) {
              <div class="grid grid-cols-2 gap-gutter-xs">
                <label class="flex flex-col gap-gutter-xs">
                  <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Date Grain</span>
                  <select
                    [ngModel]="chart().timeGrain"
                    (ngModelChange)="emitPatch({ timeGrain: $event }, true)"
                    class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-sm py-gutter-xs text-body-sm focus:border-light-primary focus:outline-none"
                  >
                    <option value="day" class="bg-light-surface-container-lowest dark:bg-dark-surface-container-low">day</option>
                    <option value="week" class="bg-light-surface-container-lowest dark:bg-dark-surface-container-low">week</option>
                    <option value="month" class="bg-light-surface-container-lowest dark:bg-dark-surface-container-low">month</option>
                    <option value="year" class="bg-light-surface-container-lowest dark:bg-dark-surface-container-low">year</option>
                  </select>
                </label>
                <label class="flex flex-col gap-gutter-xs">
                  <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Time Range</span>
                  <select
                    [ngModel]="chart().timeRange"
                    (ngModelChange)="emitPatch({ timeRange: $event }, true)"
                    class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-sm py-gutter-xs text-body-sm focus:border-light-primary focus:outline-none"
                  >
                    <option value="Last 14 days" class="bg-light-surface-container-lowest dark:bg-dark-surface-container-low">Last 14 days</option>
                    <option value="Last 30 days" class="bg-light-surface-container-lowest dark:bg-dark-surface-container-low">Last 30 days</option>
                    <option value="All time" class="bg-light-surface-container-lowest dark:bg-dark-surface-container-low">All time</option>
                  </select>
                </label>
              </div>
            }

            <!-- Y-Axis / Value Column(s) -->
            <div class="flex flex-col gap-gutter-xs">
              <div class="flex items-center justify-between">
                <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {{ yAxisLabel() }}
                </span>
                @if (supportsMultipleY()) {
                  <button
                    type="button"
                    (click)="addYMetric()"
                    class="text-label-sm text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
                  >
                    + Add Y
                  </button>
                }
              </div>

              @for (ym of effectiveYColumns(); track $index; let idx = $index) {
                <div class="flex items-center gap-1">
                  @if (usesAggregation()) {
                    <select
                      [ngModel]="ym.agg"
                      (ngModelChange)="updateYMetric(idx, { agg: $event })"
                      aria-label="Aggregation function"
                      class="w-20 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-1.5 py-gutter-xs text-body-sm font-mono focus:border-light-primary focus:outline-none"
                    >
                      <option value="SUM">SUM</option>
                      <option value="AVG">AVG</option>
                      <option value="COUNT">COUNT</option>
                      <option value="MIN">MIN</option>
                      <option value="MAX">MAX</option>
                    </select>
                  }
                  <select
                    [ngModel]="ym.column"
                    (ngModelChange)="updateYMetric(idx, { column: $event })"
                    aria-label="Numeric column"
                    class="flex-1 min-w-0 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-sm py-gutter-xs text-body-sm font-mono focus:border-light-primary focus:outline-none"
                  >
                    @if (ym.agg === 'COUNT' && usesAggregation()) {
                      <option value="*">*</option>
                    }
                    @for (nc of numericColumns(); track nc.name) {
                      <option [value]="nc.name" class="bg-light-surface-container-lowest dark:bg-dark-surface-container-low">
                        {{ nc.name }}
                      </option>
                    }
                  </select>
                  @if (effectiveYColumns().length > 1) {
                    <button
                      type="button"
                      (click)="removeYMetric(idx)"
                      aria-label="Remove metric"
                      class="w-6 h-6 inline-flex items-center justify-center rounded text-light-on-surface-variant hover:text-light-error cursor-pointer"
                    >
                      <mat-icon class="text-[14px]">close</mat-icon>
                    </button>
                  }
                </div>
              }
            </div>

            <!-- Bubble Z-Axis -->
            @if (activeFamily() === 'bubble') {
              <label class="flex flex-col gap-gutter-xs">
                <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Bubble Size (Z)</span>
                <select
                  [ngModel]="chart().zColumn || numericColumns()[0]?.name || ''"
                  (ngModelChange)="emitPatch({ zColumn: $event }, true)"
                  class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-sm py-gutter-xs text-body-sm font-mono focus:border-light-primary focus:outline-none"
                >
                  @for (nc of numericColumns(); track nc.name) {
                    <option [value]="nc.name">{{ nc.name }}</option>
                  }
                </select>
              </label>
            }

            <!-- Split By / Second Category -->
            @if (supportsSplitBy()) {
              <label class="flex flex-col gap-gutter-xs">
                <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {{ splitByLabel() }}
                </span>
                <select
                  [ngModel]="chart().groupBy"
                  (ngModelChange)="emitPatch({ groupBy: $event }, true)"
                  class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-sm py-gutter-xs text-body-sm font-mono focus:border-light-primary focus:outline-none"
                >
                  @if (activeFamily() !== 'heatmap') {
                    <option value="">None</option>
                  }
                  @for (sc of categoricalColumns(); track sc.name) {
                    <option [value]="sc.name">{{ sc.name }}</option>
                  }
                </select>
              </label>
            }

            <!-- Sort, Top N + Others, Row Limit -->
            <div class="grid grid-cols-2 gap-gutter-xs">
              <label class="flex flex-col gap-gutter-xs">
                <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Sort</span>
                <select
                  [ngModel]="chart().sortDirection ?? 'asc'"
                  (ngModelChange)="emitPatch({ sortDirection: $event }, true)"
                  class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-sm py-gutter-xs text-body-sm focus:border-light-primary focus:outline-none"
                >
                  <option value="asc">Ascending</option>
                  <option value="desc">Descending</option>
                </select>
              </label>
              <label class="flex flex-col gap-gutter-xs">
                <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Top N (+ Others)</span>
                <select
                  [ngModel]="chart().topN ?? 0"
                  (ngModelChange)="emitPatch({ topN: +$event || null }, false, true)"
                  class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-sm py-gutter-xs text-body-sm font-mono focus:border-light-primary focus:outline-none"
                >
                  <option [value]="0">All</option>
                  <option [value]="5">Top 5</option>
                  <option [value]="10">Top 10</option>
                  <option [value]="15">Top 15</option>
                </select>
              </label>
            </div>

            <label class="flex flex-col gap-gutter-xs">
              <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Row Limit</span>
              <select
                [ngModel]="chart().rowLimit"
                (ngModelChange)="emitPatch({ rowLimit: +$event }, true)"
                class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-sm py-gutter-xs text-body-sm font-mono focus:border-light-primary focus:outline-none"
              >
                <option [value]="500">500</option>
                <option [value]="1000">1000</option>
                <option [value]="5000">5000</option>
              </select>
            </label>
          </div>
        </div>
      } @else {
        <!-- Customize Tab -->
        <div role="tabpanel" class="flex flex-col gap-gutter-md">
          <!-- Chart-Specific Options -->
          <div class="flex flex-col gap-gutter-sm pb-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant">
            <span class="text-label-md text-light-primary dark:text-dark-primary">
              {{ activeFamilyLabel() }} Options
            </span>

            @switch (activeFamily()) {
              @case ('bar_column') {
                <label class="flex flex-col gap-gutter-xs">
                  <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Orientation</span>
                  <div class="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      (click)="emitPatch({ barOrientation: 'vertical', chartType: 'column' }, false)"
                      [class]="pillBtnClass((chart().barOrientation ?? 'vertical') === 'vertical')"
                    >Vertical</button>
                    <button
                      type="button"
                      (click)="emitPatch({ barOrientation: 'horizontal', chartType: 'bar' }, false)"
                      [class]="pillBtnClass(chart().barOrientation === 'horizontal')"
                    >Horizontal</button>
                  </div>
                </label>
                <label class="flex flex-col gap-gutter-xs">
                  <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Stacking</span>
                  <select
                    [ngModel]="effectiveStacking()"
                    (ngModelChange)="onStackingChange($event)"
                    class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-sm py-gutter-xs text-body-sm"
                  >
                    <option value="none">Side by side</option>
                    <option value="normal">Stacked</option>
                    <option value="percent">Stacked 100%</option>
                  </select>
                </label>
                <div class="grid grid-cols-2 gap-gutter-xs">
                  <label class="flex flex-col gap-gutter-xs">
                    <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Bar Width</span>
                    <input
                      type="number"
                      min="0"
                      max="60"
                      placeholder="Auto"
                      [ngModel]="chart().barWidth ?? 0"
                      (ngModelChange)="emitPatch({ barWidth: +$event || undefined }, false)"
                      class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-sm py-gutter-xs text-body-sm font-mono"
                    />
                  </label>
                  <label class="flex flex-col gap-gutter-xs">
                    <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Corner Radius</span>
                    <input
                      type="number"
                      min="0"
                      max="16"
                      [ngModel]="chart().barBorderRadius ?? 4"
                      (ngModelChange)="emitPatch({ barBorderRadius: +$event }, false)"
                      class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-sm py-gutter-xs text-body-sm font-mono"
                    />
                  </label>
                </div>
              }

              @case ('line') {
                <label class="flex flex-col gap-gutter-xs">
                  <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Line Style</span>
                  <select
                    [ngModel]="chart().lineStyle ?? 'smooth'"
                    (ngModelChange)="onLineStyleChange($event)"
                    class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-sm py-gutter-xs text-body-sm"
                  >
                    <option value="straight">Straight</option>
                    <option value="smooth">Smooth</option>
                    <option value="step">Step line</option>
                  </select>
                </label>
                <div class="grid grid-cols-2 gap-gutter-xs">
                  <label class="flex flex-col gap-gutter-xs">
                    <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Thickness</span>
                    <input
                      type="number"
                      min="1"
                      max="8"
                      step="0.5"
                      [ngModel]="chart().lineWidth ?? 2.5"
                      (ngModelChange)="emitPatch({ lineWidth: +$event || 2.5 }, false)"
                      class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-sm py-gutter-xs text-body-sm font-mono"
                    />
                  </label>
                  <div class="flex flex-col justify-end gap-1">
                    <label class="flex items-center justify-between text-body-sm cursor-pointer">
                      <span>Dots</span>
                      <input type="checkbox" [ngModel]="chart().showMarkers !== false" (ngModelChange)="emitPatch({ showMarkers: $event }, false)" />
                    </label>
                    <label class="flex items-center justify-between text-body-sm cursor-pointer">
                      <span>Dashed</span>
                      <input type="checkbox" [ngModel]="chart().lineDashed ?? false" (ngModelChange)="emitPatch({ lineDashed: $event }, false)" />
                    </label>
                  </div>
                </div>
              }

              @case ('area') {
                <label class="flex flex-col gap-gutter-xs">
                  <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Stacking</span>
                  <select
                    [ngModel]="effectiveStacking()"
                    (ngModelChange)="onStackingChange($event)"
                    class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-sm py-gutter-xs text-body-sm"
                  >
                    <option value="none">Overlapping</option>
                    <option value="normal">Stacked</option>
                    <option value="percent">Stacked 100%</option>
                  </select>
                </label>
                <label class="flex flex-col gap-gutter-xs">
                  <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Fill Opacity ({{ (chart().fillOpacity ?? 0.18).toFixed(2) }})
                  </span>
                  <input
                    type="range"
                    min="0.05"
                    max="0.85"
                    step="0.05"
                    [ngModel]="chart().fillOpacity ?? 0.18"
                    (ngModelChange)="emitPatch({ fillOpacity: +$event }, false)"
                  />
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
                  <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Donut Hole ({{ chart().pieInnerSize ?? 48 }}%)
                  </span>
                  <input
                    type="range"
                    min="0"
                    max="75"
                    step="4"
                    [ngModel]="chart().pieInnerSize ?? 48"
                    (ngModelChange)="emitPatch({ pieInnerSize: +$event }, false)"
                  />
                </label>
                <label class="flex flex-col gap-gutter-xs">
                  <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Slice Label</span>
                  <select
                    [ngModel]="chart().pieLabelFormat ?? 'name_percent'"
                    (ngModelChange)="emitPatch({ pieLabelFormat: $event }, false)"
                    class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-sm py-gutter-xs text-body-sm"
                  >
                    <option value="name_percent">Name + Percent</option>
                    <option value="name">Name only</option>
                    <option value="percent">Percent only</option>
                    <option value="value">Value only</option>
                  </select>
                </label>
                <div class="grid grid-cols-2 gap-gutter-xs">
                  <label class="flex flex-col gap-gutter-xs">
                    <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Start Angle</span>
                    <input
                      type="number"
                      min="0"
                      max="360"
                      [ngModel]="chart().pieStartAngle ?? 0"
                      (ngModelChange)="emitPatch({ pieStartAngle: +$event }, false)"
                      class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-sm py-gutter-xs text-body-sm font-mono"
                    />
                  </label>
                  <label class="flex flex-col gap-gutter-xs">
                    <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Slice Gap</span>
                    <input
                      type="number"
                      min="0"
                      max="8"
                      [ngModel]="chart().pieSliceGap ?? 2"
                      (ngModelChange)="emitPatch({ pieSliceGap: +$event }, false)"
                      class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-sm py-gutter-xs text-body-sm font-mono"
                    />
                  </label>
                </div>
              }

              @case ('scatter') {
                <div class="grid grid-cols-2 gap-gutter-xs">
                  <label class="flex flex-col gap-gutter-xs">
                    <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Dot Size</span>
                    <input
                      type="number"
                      min="2"
                      max="14"
                      [ngModel]="chart().scatterDotSize ?? 5"
                      (ngModelChange)="emitPatch({ scatterDotSize: +$event || 5 }, false)"
                      class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-sm py-gutter-xs text-body-sm font-mono"
                    />
                  </label>
                  <label class="flex flex-col gap-gutter-xs">
                    <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Dot Shape</span>
                    <select
                      [ngModel]="chart().scatterDotShape ?? 'circle'"
                      (ngModelChange)="emitPatch({ scatterDotShape: $event }, false)"
                      class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-sm py-gutter-xs text-body-sm"
                    >
                      <option value="circle">Circle</option>
                      <option value="square">Square</option>
                      <option value="diamond">Diamond</option>
                      <option value="triangle">Triangle</option>
                    </select>
                  </label>
                </div>
                <label class="flex items-center justify-between text-body-sm cursor-pointer">
                  <span>Show Trend Line</span>
                  <input type="checkbox" [ngModel]="chart().showTrendLine ?? false" (ngModelChange)="emitPatch({ showTrendLine: $event }, false, true)" />
                </label>
              }

              @case ('histogram') {
                <div class="grid grid-cols-2 gap-gutter-xs">
                  <label class="flex flex-col gap-gutter-xs">
                    <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Bins</span>
                    <input
                      type="number"
                      min="3"
                      max="40"
                      [ngModel]="chart().histogramBins ?? 10"
                      (ngModelChange)="emitPatch({ histogramBins: +$event || 10 }, false)"
                      class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-sm py-gutter-xs text-body-sm font-mono"
                    />
                  </label>
                  <label class="flex flex-col gap-gutter-xs">
                    <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Bar Gap</span>
                    <input
                      type="number"
                      min="0"
                      max="0.3"
                      step="0.05"
                      [ngModel]="chart().histogramGap ?? 0.05"
                      (ngModelChange)="emitPatch({ histogramGap: +$event }, false)"
                      class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-sm py-gutter-xs text-body-sm font-mono"
                    />
                  </label>
                </div>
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
                <div class="grid grid-cols-2 gap-gutter-xs">
                  <label class="flex flex-col gap-gutter-xs">
                    <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Whisker Style</span>
                    <select
                      [ngModel]="chart().whiskerStyle ?? 'solid'"
                      (ngModelChange)="emitPatch({ whiskerStyle: $event }, false)"
                      class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-sm py-gutter-xs text-body-sm"
                    >
                      <option value="solid">Solid</option>
                      <option value="dash">Dashed</option>
                    </select>
                  </label>
                  <label class="flex flex-col gap-gutter-xs">
                    <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Box Color</span>
                    <input
                      type="color"
                      [ngModel]="chart().boxColor || '#1D4ED8'"
                      (ngModelChange)="emitPatch({ boxColor: $event }, false)"
                      class="w-full h-8 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-transparent cursor-pointer"
                    />
                  </label>
                </div>
              }

              @case ('heatmap') {
                <div class="grid grid-cols-2 gap-gutter-xs">
                  <label class="flex flex-col gap-gutter-xs">
                    <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Low Color</span>
                    <input
                      type="color"
                      [ngModel]="chart().heatmapLowColor || '#DCE9FF'"
                      (ngModelChange)="emitPatch({ heatmapLowColor: $event }, false)"
                      class="w-full h-8 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-transparent cursor-pointer"
                    />
                  </label>
                  <label class="flex flex-col gap-gutter-xs">
                    <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">High Color</span>
                    <input
                      type="color"
                      [ngModel]="chart().heatmapHighColor || '#0037B0'"
                      (ngModelChange)="emitPatch({ heatmapHighColor: $event }, false)"
                      class="w-full h-8 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-transparent cursor-pointer"
                    />
                  </label>
                </div>
                <label class="flex flex-col gap-gutter-xs">
                  <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Cell Border Width</span>
                  <input
                    type="number"
                    min="0"
                    max="4"
                    [ngModel]="chart().heatmapBorderWidth ?? 1"
                    (ngModelChange)="emitPatch({ heatmapBorderWidth: +$event }, false)"
                    class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-sm py-gutter-xs text-body-sm font-mono"
                  />
                </label>
              }

              @case ('treemap') {
                <label class="flex flex-col gap-gutter-xs">
                  <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Box Layout</span>
                  <select
                    [ngModel]="chart().treemapLayout ?? 'squarified'"
                    (ngModelChange)="emitPatch({ treemapLayout: $event }, false)"
                    class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-sm py-gutter-xs text-body-sm"
                  >
                    <option value="squarified">Squarified</option>
                    <option value="stripes">Stripes</option>
                    <option value="sliceAndDice">Slice &amp; Dice</option>
                    <option value="strip">Strip</option>
                  </select>
                </label>
                <label class="flex flex-col gap-gutter-xs">
                  <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Color By</span>
                  <select
                    [ngModel]="chart().treemapColorMode ?? 'category'"
                    (ngModelChange)="emitPatch({ treemapColorMode: $event }, false)"
                    class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-sm py-gutter-xs text-body-sm"
                  >
                    <option value="category">Category</option>
                    <option value="value">Value</option>
                  </select>
                </label>
              }

              @case ('bubble') {
                <div class="grid grid-cols-2 gap-gutter-xs">
                  <label class="flex flex-col gap-gutter-xs">
                    <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Min Size</span>
                    <input
                      type="number"
                      min="4"
                      max="30"
                      [ngModel]="chart().bubbleMinSize ?? 10"
                      (ngModelChange)="emitPatch({ bubbleMinSize: +$event || 10 }, false)"
                      class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-sm py-gutter-xs text-body-sm font-mono"
                    />
                  </label>
                  <label class="flex flex-col gap-gutter-xs">
                    <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Max Size</span>
                    <input
                      type="number"
                      min="20"
                      max="100"
                      [ngModel]="chart().bubbleMaxSize ?? 56"
                      (ngModelChange)="emitPatch({ bubbleMaxSize: +$event || 56 }, false)"
                      class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-sm py-gutter-xs text-body-sm font-mono"
                    />
                  </label>
                </div>
                <label class="flex flex-col gap-gutter-xs">
                  <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Transparency ({{ (chart().bubbleOpacity ?? 0.65).toFixed(2) }})
                  </span>
                  <input
                    type="range"
                    min="0.15"
                    max="0.95"
                    step="0.05"
                    [ngModel]="chart().bubbleOpacity ?? 0.65"
                    (ngModelChange)="emitPatch({ bubbleOpacity: +$event }, false)"
                  />
                </label>
              }
            }
          </div>

          <!-- Common "Change the look" Options -->
          <div class="flex flex-col gap-gutter-sm">
            <span class="text-label-md text-light-on-surface dark:text-dark-on-surface">Change the Look</span>

            <label class="flex flex-col gap-gutter-xs">
              <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Title</span>
              <input
                type="text"
                [ngModel]="chart().title"
                (ngModelChange)="emitPatch({ title: $event || 'Untitled Chart' }, false)"
                class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest px-gutter-sm py-gutter-xs text-body-sm"
              />
            </label>

            <label class="flex flex-col gap-gutter-xs">
              <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Subtitle</span>
              <input
                type="text"
                [ngModel]="chart().subtitle"
                (ngModelChange)="emitPatch({ subtitle: $event }, false)"
                class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest px-gutter-sm py-gutter-xs text-body-sm"
              />
            </label>

            <div class="grid grid-cols-2 gap-gutter-xs">
              <label class="flex flex-col gap-gutter-xs">
                <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">X Axis Title</span>
                <input
                  type="text"
                  [ngModel]="chart().xAxisTitle ?? ''"
                  (ngModelChange)="emitPatch({ xAxisTitle: $event }, false)"
                  placeholder="Optional"
                  class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest px-gutter-sm py-gutter-xs text-body-sm"
                />
              </label>
              <label class="flex flex-col gap-gutter-xs">
                <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Y Axis Title</span>
                <input
                  type="text"
                  [ngModel]="chart().yAxisTitle ?? ''"
                  (ngModelChange)="emitPatch({ yAxisTitle: $event }, false)"
                  placeholder="Optional"
                  class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest px-gutter-sm py-gutter-xs text-body-sm"
                />
              </label>
            </div>

            <!-- Color Set -->
            <div class="flex flex-col gap-gutter-xs">
              <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Color Set</span>
              <div class="grid grid-cols-2 gap-1.5">
                @for (cs of colorSets; track cs.id) {
                  <button
                    type="button"
                    (click)="emitPatch({ colorPalette: cs.id }, false)"
                    [class]="
                      (chart().colorPalette ?? 'cobalt') === cs.id
                        ? 'flex items-center justify-between px-2 py-1.5 rounded border border-light-primary dark:border-dark-primary bg-light-surface-container-low dark:bg-dark-surface-container text-label-sm cursor-pointer'
                        : 'flex items-center justify-between px-2 py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-sm cursor-pointer'
                    "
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

            <!-- Legend -->
            <div class="grid grid-cols-2 gap-gutter-xs items-center">
              <label class="flex items-center gap-1.5 text-body-sm cursor-pointer">
                <input
                  type="checkbox"
                  [ngModel]="chart().showLegend"
                  (ngModelChange)="emitPatch({ showLegend: $event }, false)"
                />
                <span>Show Legend</span>
              </label>
              <select
                [ngModel]="chart().legendPosition ?? 'bottom'"
                (ngModelChange)="emitPatch({ legendPosition: $event }, false)"
                [disabled]="!chart().showLegend"
                aria-label="Legend position"
                class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-sm py-gutter-xs text-body-sm disabled:opacity-50"
              >
                <option value="bottom">Bottom</option>
                <option value="top">Top</option>
                <option value="left">Left</option>
                <option value="right">Right</option>
              </select>
            </div>

            <!-- Data labels & Gridlines -->
            <div class="flex items-center justify-between text-body-sm">
              <label class="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  [ngModel]="chart().showDataLabels ?? false"
                  (ngModelChange)="emitPatch({ showDataLabels: $event }, false)"
                />
                <span>Values on Chart</span>
              </label>
              <label class="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  [ngModel]="chart().showGridlines !== false"
                  (ngModelChange)="emitPatch({ showGridlines: $event }, false)"
                />
                <span>Gridlines</span>
              </label>
            </div>

            <!-- Tooltip Prefix / Suffix & Axis Margin -->
            <div class="grid grid-cols-3 gap-gutter-xs">
              <label class="flex flex-col gap-gutter-xs">
                <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Tip Prefix</span>
                <input
                  type="text"
                  [ngModel]="chart().tooltipPrefix ?? ''"
                  (ngModelChange)="emitPatch({ tooltipPrefix: $event }, false)"
                  placeholder="$"
                  class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest px-gutter-xs py-gutter-xs text-body-sm font-mono"
                />
              </label>
              <label class="flex flex-col gap-gutter-xs">
                <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Tip Suffix</span>
                <input
                  type="text"
                  [ngModel]="chart().tooltipSuffix ?? ''"
                  (ngModelChange)="emitPatch({ tooltipSuffix: $event }, false)"
                  placeholder="hrs"
                  class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest px-gutter-xs py-gutter-xs text-body-sm font-mono"
                />
              </label>
              <label class="flex flex-col gap-gutter-xs">
                <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Margin</span>
                <input
                  type="number"
                  min="4"
                  max="40"
                  [ngModel]="chart().axisMargin ?? 12"
                  (ngModelChange)="emitPatch({ axisMargin: +$event || 12 }, false)"
                  class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest px-gutter-xs py-gutter-xs text-body-sm font-mono"
                />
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
  readonly metrics = input<string[]>([]);
  readonly saving = input<boolean>(false);

  readonly chartChange = output<ChartInspectorChange>();
  readonly runClicked = output<void>();
  readonly saveClicked = output<void>();

  readonly activeTab = signal<'data' | 'customize'>('data');
  readonly chartFamilies = CHART_FAMILIES;
  readonly colorSets = COLOR_SETS;

  readonly numericColumns = computed(() =>
    this.columns().filter((c) => c.kind === 'num'),
  );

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
    if (t === 'column' || t === 'bar' || t === 'progress') return 'bar_column';
    if (t === 'line' || t === 'spline') return 'line';
    if (t === 'area' || t === 'areaspline') return 'area';
    return t as ChartFamily;
  });

  readonly activeFamilyLabel = computed(() => {
    return (
      CHART_FAMILIES.find((f) => f.family === this.activeFamily())?.label ?? 'Chart'
    );
  });

  effectiveXColumn(): string {
    const c = this.chart();
    const candidates = this.xCandidateColumns();
    if (c.xColumn && candidates.some((col) => col.name === c.xColumn)) {
      return c.xColumn;
    }
    if (c.timeColumn && candidates.some((col) => col.name === c.timeColumn)) {
      return c.timeColumn;
    }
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
    if (m) {
      return [{ agg: m[1].toUpperCase() as AggregationFn, column: m[2].trim() }];
    }
    const firstNum = this.numericColumns()[0]?.name;
    return firstNum ? [{ agg: 'SUM', column: firstNum }] : [{ agg: 'COUNT', column: '*' }];
  }

  effectiveStacking(): StackingMode {
    const c = this.chart();
    if (c.stackingMode) return c.stackingMode;
    return c.stacked ? 'normal' : 'none';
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
    const fam = this.activeFamily();
    return !['scatter', 'bubble', 'histogram', 'boxplot'].includes(fam);
  }

  supportsMultipleY(): boolean {
    const fam = this.activeFamily();
    return fam === 'bar_column' || fam === 'line' || fam === 'area';
  }

  supportsSplitBy(): boolean {
    const fam = this.activeFamily();
    return !['pie', 'histogram', 'boxplot'].includes(fam);
  }

  selectFamily(family: ChartFamily, defaultType: ChartType): void {
    const c = this.chart();
    const nums = this.numericColumns();
    const cats = this.categoricalColumns();

    const patch: Partial<ChartConfig> = { chartType: defaultType };

    if (family === 'bar_column') {
      patch.chartType = c.barOrientation === 'horizontal' ? 'bar' : 'column';
    } else if (family === 'line') {
      patch.chartType = c.lineStyle === 'straight' || c.lineStyle === 'step' ? 'line' : 'spline';
    } else if (family === 'area') {
      patch.chartType = c.areaSmooth === false ? 'area' : 'areaspline';
    }

    if ((family === 'scatter' || family === 'bubble') && nums.length > 0) {
      const currentXIsNum = nums.some((n) => n.name === c.xColumn);
      if (!currentXIsNum) {
        patch.xColumn = nums[0].name;
      }
      if (family === 'bubble' && !c.zColumn) {
        patch.zColumn = nums[Math.min(2, nums.length - 1)].name;
      }
    } else if (family === 'heatmap') {
      const strCols = cats.filter((col) => col.kind !== 'time');
      if (!c.xColumn && strCols[0]) patch.xColumn = strCols[0].name;
      if (!c.groupBy && (strCols[1] || cats[0])) {
        patch.groupBy = (strCols[1] ?? cats[0]).name;
      }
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
    this.emitPatch(
      {
        xColumn: colName,
        timeColumn: isTime ? colName : this.chart().timeColumn,
      },
      true,
    );
  }

  addYMetric(): void {
    const current = this.effectiveYColumns();
    const nums = this.numericColumns();
    const nextCol = nums[current.length % Math.max(1, nums.length)]?.name ?? '*';
    const nextList: MetricColumnSpec[] = [
      ...current,
      { agg: nextCol === '*' ? 'COUNT' : 'AVG', column: nextCol },
    ];
    this.emitPatch({ yColumns: nextList }, true);
  }

  updateYMetric(index: number, partial: Partial<MetricColumnSpec>): void {
    const list = this.effectiveYColumns().map((item, i) =>
      i === index ? { ...item, ...partial } : item,
    );
    const primary = list[0];
    const primaryStr =
      primary.agg === 'COUNT' && primary.column === '*'
        ? 'COUNT(*)'
        : `${primary.agg}(${primary.column})`;
    this.emitPatch({ yColumns: list, metric: primaryStr }, true);
  }

  removeYMetric(index: number): void {
    const list = this.effectiveYColumns().filter((_, i) => i !== index);
    if (list.length === 0) return;
    const primary = list[0];
    const primaryStr =
      primary.agg === 'COUNT' && primary.column === '*'
        ? 'COUNT(*)'
        : `${primary.agg}(${primary.column})`;
    this.emitPatch({ yColumns: list, metric: primaryStr }, true);
  }

  onStackingChange(mode: StackingMode): void {
    this.emitPatch({ stackingMode: mode, stacked: mode !== 'none' }, false);
  }

  onLineStyleChange(style: 'straight' | 'smooth' | 'step'): void {
    this.emitPatch(
      {
        lineStyle: style,
        chartType: style === 'smooth' ? 'spline' : 'line',
      },
      false,
    );
  }

  emitPatch(
    patch: Partial<ChartConfig>,
    rebuildSql: boolean,
    rederiveOnly = false,
  ): void {
    this.chartChange.emit({ patch, rebuildSql, rederiveOnly });
  }

  tabClass(tab: 'data' | 'customize'): string {
    return this.activeTab() === tab
      ? 'pb-gutter-sm border-b-2 border-light-primary dark:border-dark-primary text-light-primary dark:text-dark-primary font-body cursor-pointer'
      : 'pb-gutter-sm border-b-2 border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface font-body cursor-pointer';
  }

  pillBtnClass(active: boolean): string {
    return active
      ? 'px-2 py-1 rounded border border-light-primary dark:border-dark-primary bg-light-surface-container-low dark:bg-dark-surface-container text-light-primary dark:text-dark-primary text-label-sm cursor-pointer'
      : 'px-2 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant text-label-sm cursor-pointer';
  }
}
