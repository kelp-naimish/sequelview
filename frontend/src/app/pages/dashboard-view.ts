import {
  ChangeDetectionStrategy,
  Component,
  PLATFORM_ID,
  computed,
  inject,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { AppBar } from '../components/app-bar';
import { ChartCanvas } from '../components/chart-canvas';
import { WorkspaceService } from '../services/workspace.service';
import { ChartConfig } from '../models/sequelview.models';

@Component({
  selector: 'app-dashboard-view',
  imports: [RouterLink, ReactiveFormsModule, MatIconModule, AppBar, ChartCanvas],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-screen flex flex-col bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
      <app-bar />

      @if (!dashboard()) {
        <main class="flex-1 max-w-7xl w-full mx-auto px-page-margin py-section">
          <div class="bg-light-surface-container-lowest dark:bg-dark-surface-container-low rounded mui-elevation-2 p-section flex flex-col items-center justify-center text-center gap-gutter-md py-16">
            @if (workspace.loading()) {
              <p class="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Loading dashboard from backend…
              </p>
            } @else {
              <mat-icon class="text-[36px] text-light-on-surface-variant dark:text-dark-on-surface-variant">error_outline</mat-icon>
              <h1 class="font-headline text-title-lg">Dashboard not found</h1>
              @if (workspace.error()) {
                <p class="text-body-sm font-mono text-light-error dark:text-dark-error">{{ workspace.error() }}</p>
              }
              <a routerLink="/" class="sv-btn-primary text-label-md uppercase tracking-wider">Back to Dashboards</a>
            }
          </div>
        </main>
      } @else {
        <div class="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-b border-light-outline-variant dark:border-dark-outline-variant px-page-margin py-gutter-md">
          <div class="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-gutter-md">
            <div class="flex flex-wrap items-center gap-gutter-sm">
              <nav aria-label="Breadcrumb" class="flex items-center gap-gutter-xs">
                <a routerLink="/" class="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary whitespace-nowrap">
                  Dashboards
                </a>
                <mat-icon class="text-[16px] text-light-on-surface-variant dark:text-dark-on-surface-variant" aria-hidden="true">chevron_right</mat-icon>
              </nav>
              <h1 class="font-headline text-headline-md">{{ dashboard()!.title }}</h1>
              <button
                type="button"
                (click)="toggleFavorite()"
                [attr.aria-pressed]="dashboard()!.isFavorite"
                title="Favorite dashboard"
                aria-label="Favorite dashboard"
                class="sv-icon-btn !text-warning"
              >
                <mat-icon class="text-[20px]" [style.font-variation-settings]="starVariation()" aria-hidden="true">star</mat-icon>
              </button>
            </div>

            <div class="flex flex-wrap items-center gap-gutter-sm relative">
              <a [routerLink]="['/dashboard', dashboard()!.id, 'vizualization']" class="sv-btn-primary shrink-0">
                <mat-icon class="text-[18px]" aria-hidden="true">add</mat-icon>
                <span class="text-label-md uppercase tracking-wider">Create New</span>
              </a>

              <button type="button" (click)="openShareModal()" class="sv-btn-secondary shrink-0">
                <mat-icon class="text-[16px]" aria-hidden="true">share</mat-icon>
                <span class="text-label-md uppercase tracking-wider">Share</span>
              </button>

              <button
                type="button"
                (click)="toggleEditMode()"
                [attr.aria-pressed]="editMode()"
                [class]="editMode() ? 'sv-btn-secondary !bg-light-surface-container dark:!bg-dark-surface-container-high !border-light-primary dark:!border-dark-primary shrink-0' : 'sv-btn-secondary shrink-0'"
              >
                <mat-icon class="text-[16px]" aria-hidden="true">edit_square</mat-icon>
                <span class="text-label-md uppercase tracking-wider">{{ editMode() ? 'Done Editing' : 'Edit Dashboard' }}</span>
              </button>

              <button
                type="button"
                (click)="overflowOpen.set(!overflowOpen())"
                [attr.aria-expanded]="overflowOpen()"
                aria-haspopup="menu"
                title="Dashboard options"
                aria-label="Dashboard options"
                class="sv-icon-btn !w-9 !h-9"
              >
                <mat-icon class="text-[20px]" aria-hidden="true">more_vert</mat-icon>
              </button>

              @if (overflowOpen()) {
                <div
                  role="menu"
                  class="absolute right-0 top-11 z-30 w-56 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-low mui-elevation-8 py-gutter-xs border border-light-outline-variant/50 dark:border-dark-outline-variant"
                >
                  <button type="button" role="menuitem" (click)="cloneDashboard()" class="w-full px-gutter-lg py-gutter-sm text-left text-body-sm flex items-center gap-gutter-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container cursor-pointer">
                    <mat-icon class="text-[18px] text-light-on-surface-variant dark:text-dark-on-surface-variant" aria-hidden="true">content_copy</mat-icon>
                    <span>Clone Dashboard</span>
                  </button>
                  <button type="button" role="menuitem" (click)="downloadSnapshot()" class="w-full px-gutter-lg py-gutter-sm text-left text-body-sm flex items-center gap-gutter-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container cursor-pointer">
                    <mat-icon class="text-[18px] text-light-on-surface-variant dark:text-dark-on-surface-variant" aria-hidden="true">download</mat-icon>
                    <span>Download as Image / PDF</span>
                  </button>
                  <button type="button" role="menuitem" (click)="copyEmbedUrl()" class="w-full px-gutter-lg py-gutter-sm text-left text-body-sm flex items-center gap-gutter-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container cursor-pointer">
                    <mat-icon class="text-[18px] text-light-on-surface-variant dark:text-dark-on-surface-variant" aria-hidden="true">code</mat-icon>
                    <span>Copy Embed URL</span>
                  </button>
                </div>
              }
            </div>
          </div>
        </div>

        <div class="flex-1 flex min-h-0">
          <main class="flex-1 max-w-7xl w-full mx-auto px-page-margin py-gutter-xl flex flex-col gap-gutter-xl">
            @if (toastMessage()) {
              <div class="px-gutter-lg py-gutter-sm rounded bg-light-inverse-surface dark:bg-dark-surface-container-highest text-light-inverse-on-surface dark:text-dark-on-surface text-body-sm flex items-center justify-between mui-elevation-2">
                <span>{{ toastMessage() }}</span>
                <button type="button" (click)="toastMessage.set('')" aria-label="Dismiss message" class="opacity-80 hover:opacity-100 cursor-pointer">
                  <mat-icon class="text-[16px]">close</mat-icon>
                </button>
              </div>
            }

            @if (dashboard()!.charts.length === 0) {
              <div class="bg-light-surface-container-lowest dark:bg-dark-surface-container-low rounded mui-elevation-2 p-section flex flex-col items-center justify-center text-center gap-gutter-md py-16">
                <mat-icon class="text-[36px] text-light-on-surface-variant dark:text-dark-on-surface-variant">bar_chart</mat-icon>
                <div class="flex flex-col gap-gutter-xs">
                  <h2 class="font-headline text-title-lg">No visualizations on this dashboard</h2>
                  <p class="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Create a new SQL visualization or add saved charts from the Component Palette.
                  </p>
                </div>
                <a [routerLink]="['/dashboard', dashboard()!.id, 'vizualization']" class="sv-btn-primary">
                  <mat-icon class="text-[18px]">add</mat-icon>
                  <span class="text-label-md uppercase tracking-wider">Create First Chart</span>
                </a>
              </div>
            } @else {
              <section aria-label="Dashboard visualizations" class="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl">
                @for (chart of dashboard()!.charts; track chart.id; let i = $index) {
                  <article [class]="colSpanClass(chart.colSpan) + ' bg-light-surface-container-lowest dark:bg-dark-surface-container-low rounded mui-elevation-2 p-gutter-xl flex flex-col justify-between gap-gutter-lg'">
                    <header class="flex items-start justify-between gap-gutter-md">
                      <div class="min-w-0 flex-1">
                        <h2 class="font-headline text-title-lg truncate">{{ chart.title }}</h2>
                        <p class="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">{{ chart.subtitle }}</p>
                      </div>

                      <div class="flex items-center gap-gutter-xs shrink-0">
                        @if (editMode()) {
                          <button type="button" (click)="cycleChartWidth(chart)" title="Resize card width" class="px-gutter-sm py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-sm hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container cursor-pointer">
                            {{ chart.colSpan }}/12
                          </button>
                          <button type="button" (click)="moveChart(chart.id, -1)" [disabled]="i === 0" title="Move earlier" aria-label="Move chart earlier" class="sv-icon-btn !w-7 !h-7">
                            <mat-icon class="text-[16px]">chevron_left</mat-icon>
                          </button>
                          <button type="button" (click)="moveChart(chart.id, 1)" [disabled]="i === dashboard()!.charts.length - 1" title="Move later" aria-label="Move chart later" class="sv-icon-btn !w-7 !h-7">
                            <mat-icon class="text-[16px]">chevron_right</mat-icon>
                          </button>
                          <button type="button" (click)="removeChart(chart.id)" title="Remove from dashboard" aria-label="Remove chart from dashboard" class="sv-icon-btn !w-7 !h-7 !text-light-error dark:!text-dark-error">
                            <mat-icon class="text-[16px]">delete</mat-icon>
                          </button>
                        } @else {
                          <a
                            [routerLink]="['/dashboard', dashboard()!.id, 'vizualization', chart.id]"
                            title="Edit chart in Explore"
                            [attr.aria-label]="'Edit ' + chart.title"
                            class="sv-icon-btn hover:text-light-primary dark:hover:text-dark-primary"
                          >
                            <mat-icon class="text-[18px]" aria-hidden="true">edit_square</mat-icon>
                          </a>
                        }
                      </div>
                    </header>

                    <app-chart-canvas [config]="chart" [compact]="true" [ariaLabel]="chart.title" />
                  </article>
                }
              </section>
            }
          </main>

          @if (editMode()) {
            <aside aria-label="Dashboard edit palette" class="w-72 shrink-0 bg-light-surface-container-lowest dark:bg-dark-surface-container-low mui-elevation-4 border-l border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-lg">
              <div class="flex items-center justify-between">
                <h2 class="font-headline text-title-md">Component Palette</h2>
                <button type="button" (click)="editMode.set(false)" aria-label="Close edit palette" class="sv-icon-btn">
                  <mat-icon class="text-[18px]" aria-hidden="true">close</mat-icon>
                </button>
              </div>

              <div role="tablist" aria-label="Palette sections" class="flex border-b border-light-outline-variant dark:border-dark-outline-variant gap-gutter-lg">
                <button type="button" role="tab" [attr.aria-selected]="paletteTab() === 'charts'" (click)="paletteTab.set('charts')" [class]="paletteTabClass('charts')">Charts</button>
                <button type="button" role="tab" [attr.aria-selected]="paletteTab() === 'layout'" (click)="paletteTab.set('layout')" [class]="paletteTabClass('layout')">Layout</button>
              </div>

              @if (paletteTab() === 'charts') {
                <div class="flex flex-col gap-gutter-sm">
                  <input type="search" [formControl]="paletteSearchControl" placeholder="Search saved charts..." aria-label="Search saved charts" class="sv-input-card !px-gutter-md !py-gutter-sm" />
                  <p class="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Click a saved chart to add it to this dashboard:</p>
                  @for (item of filteredLibraryCharts(); track item.id) {
                    <button type="button" (click)="addSavedChart(item)" class="w-full text-left p-gutter-md rounded mui-elevation-1 bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant/60 dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary flex items-center justify-between gap-gutter-sm text-body-sm transition-colors duration-100 cursor-pointer">
                      <span class="inline-flex items-center gap-gutter-sm min-w-0">
                        <mat-icon class="text-[18px] text-light-primary dark:text-dark-primary shrink-0" aria-hidden="true">{{ chartIcon(item.chartType) }}</mat-icon>
                        <span class="truncate">{{ item.title }}</span>
                      </span>
                      <mat-icon class="text-[16px] text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">add</mat-icon>
                    </button>
                  } @empty {
                    <p class="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">No saved visualizations yet.</p>
                  }
                </div>
              } @else {
                <div class="flex flex-col gap-gutter-md text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <p>Use the controls on each chart card to adjust grid column spans (4/12, 6/12, 8/12, or 12/12), reorder cards, or remove visualizations.</p>
                  <div class="flex flex-col gap-gutter-xs">
                    <button type="button" (click)="applyUniformSpan(6)" class="sv-btn-secondary !justify-start !text-light-on-surface dark:!text-dark-on-surface !border-light-outline-variant dark:!border-dark-outline-variant">2-Column Split (6/12 each)</button>
                    <button type="button" (click)="applyUniformSpan(12)" class="sv-btn-secondary !justify-start !text-light-on-surface dark:!text-dark-on-surface !border-light-outline-variant dark:!border-dark-outline-variant">Stacked Full Width (12/12)</button>
                  </div>
                </div>
              }
            </aside>
          }
        </div>

        @if (shareModalOpen()) {
          <div class="fixed inset-0 z-50 flex items-center justify-center p-page-margin" role="dialog" aria-modal="true" aria-labelledby="share-modal-title" (keydown.escape)="shareModalOpen.set(false)">
            <button type="button" tabindex="-1" aria-label="Close share dialog" (click)="shareModalOpen.set(false)" class="absolute inset-0 bg-light-on-surface/40 dark:bg-black/60 backdrop-blur-[1px] cursor-default"></button>
            <div class="relative z-10 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-low mui-elevation-8 w-full max-w-md overflow-hidden">
              <header class="flex items-start justify-between gap-gutter-md px-gutter-xl pt-gutter-xl pb-gutter-md">
                <div>
                  <h2 id="share-modal-title" class="font-headline text-title-lg">Share Dashboard</h2>
                  <p class="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Anyone with this link can view live charts.</p>
                </div>
                <button type="button" (click)="shareModalOpen.set(false)" aria-label="Close dialog" class="sv-icon-btn">
                  <mat-icon class="text-[18px]" aria-hidden="true">close</mat-icon>
                </button>
              </header>
              <div class="px-gutter-xl py-gutter-md">
                <fieldset class="rounded border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md pb-gutter-sm pt-0">
                  <legend class="text-label-sm px-gutter-xs text-light-primary dark:text-dark-primary">Public URL</legend>
                  <input type="text" readonly [value]="shareUrl()" class="w-full border-0 bg-transparent p-0 font-mono text-mono-sm focus:ring-0 focus:outline-none" />
                </fieldset>
              </div>
              <footer class="flex items-center justify-end gap-gutter-sm px-gutter-xl py-gutter-lg">
                <button type="button" (click)="copyShareLink()" class="sv-btn-primary">
                  <span class="text-label-lg uppercase tracking-wider">{{ copiedShare() ? 'Copied' : 'Copy Link' }}</span>
                </button>
              </footer>
            </div>
          </div>
        }
      }
    </div>
  `,
})
export class DashboardView {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);
  readonly workspace = inject(WorkspaceService);

  readonly dashboardId = signal<string>('');
  readonly dashboard = computed(() => this.workspace.getDashboard(this.dashboardId()));
  readonly editMode = signal<boolean>(false);
  readonly paletteTab = signal<'charts' | 'layout'>('charts');
  readonly overflowOpen = signal<boolean>(false);
  readonly shareModalOpen = signal<boolean>(false);
  readonly copiedShare = signal<boolean>(false);
  readonly toastMessage = signal<string>('');

  readonly paletteSearchControl = new FormControl<string>('', { nonNullable: true });
  readonly paletteSearch = signal<string>('');

  readonly shareUrl = computed(() => {
    const dash = this.dashboard();
    const token = dash?.shareToken || dash?.id || '';
    const origin = isPlatformBrowser(this.platformId) ? window.location.origin : 'https://sequelview.io';
    return `${origin}/dashboard/s/${token}`;
  });

  readonly filteredLibraryCharts = computed(() => {
    const q = this.paletteSearch().trim().toLowerCase();
    const lib = this.workspace.savedChartsLibrary();
    return q ? lib.filter((c) => c.title.toLowerCase().includes(q)) : lib;
  });

  constructor() {
    this.route.paramMap.subscribe((params) => {
      const publicId = params.get('publicId');
      const id = params.get('id');
      if (publicId) {
        void this.workspace.loadPublicDashboardAsync(publicId).then((loaded) => {
          if (loaded) this.dashboardId.set(loaded.id);
        });
      } else if (id) {
        this.dashboardId.set(id);
        void this.workspace.ensureDashboardLoaded(id);
      }
    });
    this.paletteSearchControl.valueChanges.subscribe((v) => this.paletteSearch.set(v));
  }

  starVariation(): string {
    return this.dashboard()?.isFavorite ? "'FILL' 1" : "'FILL' 0";
  }

  colSpanClass(span: 4 | 6 | 8 | 12): string {
    const map: Record<4 | 6 | 8 | 12, string> = {
      4: 'lg:col-span-4',
      6: 'lg:col-span-6',
      8: 'lg:col-span-8',
      12: 'lg:col-span-12',
    };
    return map[span] ?? 'lg:col-span-8';
  }

  paletteTabClass(tab: 'charts' | 'layout'): string {
    return this.paletteTab() === tab
      ? 'pb-gutter-sm border-b-2 border-light-primary dark:border-dark-primary text-light-primary dark:text-dark-primary text-label-md uppercase tracking-wider cursor-pointer'
      : 'pb-gutter-sm border-b-2 border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant text-label-md uppercase tracking-wider cursor-pointer';
  }

  chartIcon(type: ChartConfig['chartType']): string {
    if (['line', 'spline', 'area', 'areaspline'].includes(type)) return 'show_chart';
    if (type === 'pie') return 'pie_chart';
    if (type === 'scatter' || type === 'bubble') return 'scatter_plot';
    if (type === 'heatmap') return 'grid_on';
    if (type === 'treemap') return 'dashboard';
    if (type === 'boxplot') return 'candlestick_chart';
    if (type === 'histogram') return 'equalizer';
    return 'bar_chart';
  }

  toggleFavorite(): void {
    const id = this.dashboard()?.id;
    if (id) {
      void this.workspace.toggleFavorite(id).catch(() => this.toastMessage.set('Could not update favorite status.'));
    }
  }

  toggleEditMode(): void {
    this.editMode.update((v) => !v);
    this.overflowOpen.set(false);
  }

  async openShareModal(): Promise<void> {
    const id = this.dashboard()?.id;
    if (!id) return;
    this.copiedShare.set(false);
    this.overflowOpen.set(false);
    this.shareModalOpen.set(true);
    try {
      await this.workspace.shareDashboardAsync(id);
    } catch {
      this.toastMessage.set('Could not generate public share link.');
    }
  }

  copyShareLink(): void {
    if (isPlatformBrowser(this.platformId) && navigator.clipboard) {
      void navigator.clipboard.writeText(this.shareUrl());
    }
    this.copiedShare.set(true);
    setTimeout(() => this.shareModalOpen.set(false), 600);
  }

  async cloneDashboard(): Promise<void> {
    const id = this.dashboard()?.id;
    if (!id) return;
    this.overflowOpen.set(false);
    try {
      const cloned = await this.workspace.cloneDashboardAsync(id);
      void this.router.navigate(['/dashboard', cloned.id]);
    } catch {
      this.toastMessage.set('Failed to clone dashboard.');
    }
  }

  downloadSnapshot(): void {
    this.overflowOpen.set(false);
    if (isPlatformBrowser(this.platformId)) window.print();
  }

  copyEmbedUrl(): void {
    if (isPlatformBrowser(this.platformId) && navigator.clipboard) {
      void navigator.clipboard.writeText(this.shareUrl());
    }
    this.overflowOpen.set(false);
    this.toastMessage.set('Embed URL copied to clipboard.');
  }

  async addSavedChart(template: ChartConfig): Promise<void> {
    const id = this.dashboard()?.id;
    if (!id) return;
    try {
      await this.workspace.addChartToDashboard(id, template);
      this.toastMessage.set(`Added "${template.title}" to dashboard.`);
    } catch {
      this.toastMessage.set('Failed to add chart.');
    }
  }

  moveChart(chartId: string, direction: -1 | 1): void {
    const id = this.dashboard()?.id;
    if (id) void this.workspace.moveChart(id, chartId, direction);
  }

  removeChart(chartId: string): void {
    const id = this.dashboard()?.id;
    if (id) void this.workspace.removeChartFromDashboard(id, chartId);
  }

  cycleChartWidth(chart: ChartConfig): void {
    const id = this.dashboard()?.id;
    if (!id) return;
    const order: (4 | 6 | 8 | 12)[] = [4, 6, 8, 12];
    void this.workspace.resizeChart(id, chart.id, order[(order.indexOf(chart.colSpan) + 1) % order.length]);
  }

  applyUniformSpan(span: 6 | 12): void {
    const dash = this.dashboard();
    if (!dash) return;
    dash.charts.forEach((c) => void this.workspace.resizeChart(dash.id, c.id, span));
  }
}
