import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import {
  ChartConfig,
  ChartFamily,
  ColorPaletteId,
  StackingMode,
} from '../models/sequelview.models';
import { ChartInspectorChange } from './chart-inspector.types';

const COLOR_SETS: { id: ColorPaletteId; label: string; swatches: string[] }[] = [
  { id: 'cobalt', label: 'Cobalt Ledger', swatches: ['#0037B0', '#006591', '#7F2500'] },
  { id: 'ocean', label: 'Ocean Slate', swatches: ['#0284C7', '#0D9488', '#4F46E5'] },
  { id: 'amber', label: 'Amber Signal', swatches: ['#B45309', '#DC2626', '#0F766E'] },
  { id: 'aurora', label: 'Aurora Mint', swatches: ['#15803D', '#0369A1', '#7E22CE'] },
];

@Component({
  selector: 'app-chart-customization',
  imports: [FormsModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div role="tabpanel" class="flex flex-col gap-gutter-md">
      <div class="flex flex-col gap-gutter-sm pb-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant">
        <span class="text-label-md text-light-primary dark:text-dark-primary">{{ familyLabel() }} Options</span>

        @switch (family()) {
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
  `,
})
export class ChartCustomization {
  readonly chart = input.required<ChartConfig>();
  readonly family = input.required<ChartFamily>();
  readonly familyLabel = input.required<string>();
  readonly chartChange = output<ChartInspectorChange>();
  readonly colorSets = COLOR_SETS;

  effectiveStacking(): StackingMode {
    const chart = this.chart();
    return chart.stackingMode ?? (chart.stacked ? 'normal' : 'none');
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

  pillBtnClass(active: boolean): string {
    return active
      ? 'px-2 py-1 rounded border border-light-primary dark:border-dark-primary bg-light-surface-container-low dark:bg-dark-surface-container text-light-primary dark:text-dark-primary text-label-sm cursor-pointer'
      : 'px-2 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant text-label-sm cursor-pointer';
  }
}
