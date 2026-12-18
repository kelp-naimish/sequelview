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
  ChartConfig,
  ChartFamily,
  ChartType,
  DatasetColumn,
} from '../models/sequelview.models';
import { ChartCustomization } from './chart-customization';
import type { ChartInspectorChange } from './chart-inspector.types';
export type { ChartInspectorChange } from './chart-inspector.types';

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

@Component({
  selector: 'app-chart-inspector',
  imports: [FormsModule, MatIconModule, ChartCustomization],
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
                <select [ngModel]="chart().xColumn ?? ''" (ngModelChange)="onXColumnChange($event)" class="sv-input font-mono">
                  <option value="">Select column</option>
                  @for (col of columns(); track col.name) {
                    <option [value]="col.name">{{ col.name }} ({{ col.shortType }})</option>
                  }
                </select>
              </label>
            }

            <label class="flex flex-col gap-gutter-xs">
              <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{{ yAxisLabel() }}</span>
              <select [ngModel]="chart().yColumn ?? ''" (ngModelChange)="onYColumnChange($event)" aria-label="Y axis column" class="sv-input font-mono">
                <option value="">Select column</option>
                @for (col of columns(); track col.name) {
                  <option [value]="col.name">{{ col.name }} ({{ col.shortType }})</option>
                }
              </select>
            </label>

            @if (activeFamily() === 'bubble') {
              <label class="flex flex-col gap-gutter-xs">
                <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Bubble Size (Z)</span>
                <select [ngModel]="chart().zColumn ?? ''" (ngModelChange)="emitPatch({ zColumn: $event }, true)" class="sv-input font-mono">
                  <option value="">Select column</option>
                  @for (col of columns(); track col.name) {
                    <option [value]="col.name">{{ col.name }}</option>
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
                  } @else {
                    <option value="">Select column</option>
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
        <app-chart-customization
          [chart]="chart()"
          [family]="activeFamily()"
          [familyLabel]="activeFamilyLabel()"
          (chartChange)="chartChange.emit($event)"
        />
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

  readonly categoricalColumns = computed(() =>
    this.columns().filter((c) => c.kind === 'str' || c.kind === 'uuid' || c.kind === 'time'),
  );

  readonly activeFamily = computed<ChartFamily>(() => {
    const t = this.chart().chartType;
    if (t === 'column' || t === 'bar') return 'bar_column';
    if (t === 'line' || t === 'spline') return 'line';
    if (t === 'area' || t === 'areaspline') return 'area';
    return t as ChartFamily;
  });

  readonly activeFamilyLabel = computed(
    () => CHART_FAMILIES.find((family) => family.family === this.activeFamily())?.label ?? 'Chart',
  );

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
    return 'Y Axis (COUNT)';
  }

  splitByLabel(): string {
    const fam = this.activeFamily();
    if (fam === 'heatmap') return 'Y Category';
    if (fam === 'treemap') return 'Sub-Category (Optional)';
    return 'Split By';
  }

  supportsSplitBy(): boolean {
    return !['pie', 'histogram', 'boxplot'].includes(this.activeFamily());
  }

  selectFamily(family: ChartFamily, defaultType: ChartType): void {
    const c = this.chart();
    const patch: Partial<ChartConfig> = { chartType: defaultType };

    if (family === 'bar_column') patch.chartType = c.barOrientation === 'horizontal' ? 'bar' : 'column';
    else if (family === 'line') patch.chartType = c.lineStyle === 'straight' || c.lineStyle === 'step' ? 'line' : 'spline';
    else if (family === 'area') patch.chartType = c.areaSmooth === false ? 'area' : 'areaspline';

    this.emitPatch(patch, true);
  }

  onXColumnChange(colName: string): void {
    this.emitPatch({ xColumn: colName }, true);
  }

  onYColumnChange(column: string): void {
    this.emitPatch({ yColumn: column }, true);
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

}
