import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { AppBar } from '../components/app-bar';
import { ChartCanvas } from '../components/chart-canvas';
import {
  ChartInspectorChange,
  ChartInspectorComponent,
} from '../components/chart-inspector';
import { WorkspaceService } from '../services/workspace.service';
import { SqlEngineService } from '../services/sql-engine.service';
import { ChartDraftService } from '../services/chart-draft.service';
import {
  ChartConfig,
  DatasetColumn,
  SqlCellValue,
  SqlQueryResult,
} from '../models/sequelview.models';

@Component({
  selector: 'app-visualization-builder',
  imports: [
    RouterLink,
    ReactiveFormsModule,
    MatIconModule,
    AppBar,
    ChartCanvas,
    ChartInspectorComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-screen flex flex-col bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
      <app-bar />

      <!-- Contextual Builder Toolbar -->
      <div class="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-b border-light-outline-variant dark:border-dark-outline-variant px-page-margin py-gutter-md">
        <div class="flex flex-wrap items-center justify-between gap-gutter-md">
          <div class="flex items-center gap-gutter-xs min-w-0">
            <a
              [routerLink]="dashboardId() ? ['/dashboard', dashboardId()] : ['/']"
              class="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary whitespace-nowrap"
            >
              {{ dashboard()?.title || 'Dashboards' }}
            </a>
            <mat-icon class="text-[16px] text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0" aria-hidden="true">
              chevron_right
            </mat-icon>
            <h1 class="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface truncate">
              {{ chart().title }}
            </h1>
          </div>

          <div class="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              (click)="resetToNewChart()"
              class="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-primary dark:text-dark-primary border border-light-primary/40 dark:border-dark-primary/40 hover:bg-light-surface-container-low transition-colors duration-100 whitespace-nowrap cursor-pointer"
            >
              <mat-icon class="text-[16px]" aria-hidden="true">add</mat-icon>
              <span class="text-label-lg uppercase tracking-wider">New</span>
            </button>

            <a
              [routerLink]="dashboardId() ? ['/dashboard', dashboardId()] : ['/']"
              class="inline-flex items-center px-gutter-md py-gutter-xs rounded text-light-primary dark:text-dark-primary hover:bg-light-surface-container-low transition-colors duration-100 whitespace-nowrap"
            >
              <span class="text-label-lg uppercase tracking-wider">Cancel</span>
            </a>

            <button
              type="button"
              (click)="saveToLibrary()"
              class="inline-flex items-center px-gutter-md py-gutter-xs rounded bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-primary dark:text-dark-primary border border-light-primary/40 dark:border-dark-primary/40 hover:bg-light-surface-container-low transition-colors duration-100 whitespace-nowrap cursor-pointer"
            >
              <span class="text-label-lg uppercase tracking-wider">
                {{ savedFeedback() ? 'Saved to Library' : 'Save to Library' }}
              </span>
            </button>

            <button
              type="button"
              (click)="saveAndReturn()"
              [disabled]="saving() || !dashboardId()"
              class="inline-flex items-center px-gutter-lg py-gutter-xs rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary mui-elevation-2 hover:bg-light-primary-container disabled:opacity-50 transition-colors duration-100 whitespace-nowrap cursor-pointer"
            >
              <span class="text-label-lg uppercase tracking-wider">
                {{ saving() ? 'Saving...' : 'Save and Return' }}
              </span>
            </button>
          </div>
        </div>
      </div>

      <!-- 3-Pane Workbench -->
      <main class="flex-1 flex flex-col lg:flex-row min-h-0">
        <!-- Pane 1: Dataset Panel -->
        <aside
          class="w-full lg:w-64 shrink-0 bg-light-surface-container-low dark:bg-dark-surface-container-low border-b lg:border-b-0 lg:border-r border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
        >
          <div class="flex items-center justify-between gap-gutter-sm">
            <div class="flex flex-col min-w-0">
              <h2 class="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">Dataset</h2>
              <span class="font-mono text-mono-sm text-light-secondary dark:text-dark-secondary truncate">
                {{ chart().tableName || 'No table' }} · {{ chart().datasetId || 'No dataset' }}
              </span>
            </div>
            <button
              type="button"
              (click)="controlsCollapsed.set(!controlsCollapsed())"
              [title]="controlsCollapsed() ? 'Expand Data and Customize Panel' : 'Collapse Data and Customize Panel'"
              [attr.aria-expanded]="!controlsCollapsed()"
              aria-label="Toggle Data and Customize Panel"
              class="inline-flex items-center justify-center w-8 h-8 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors duration-100 cursor-pointer"
            >
              <mat-icon class="text-[18px]" aria-hidden="true">
                {{ controlsCollapsed() ? 'chevron_right' : 'chevron_left' }}
              </mat-icon>
            </button>
          </div>

          <div class="flex flex-col gap-gutter-md">
            @if ((dataset()?.tables?.length ?? 0) > 1) {
              <label class="flex flex-col gap-gutter-xs">
                <span class="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Table</span>
                <select
                  [value]="chart().tableName"
                  (change)="onTableChange($event)"
                  class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-gutter-sm py-gutter-xs text-body-sm font-mono focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                >
                  @for (tbl of dataset()?.tables ?? []; track tbl.name) {
                    <option [value]="tbl.name" class="bg-light-surface-container-lowest dark:bg-dark-surface-container-low">
                      {{ tbl.name }}
                    </option>
                  }
                </select>
              </label>
            }

            <label class="relative flex items-center">
              <mat-icon
                class="text-[16px] text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-gutter-sm pointer-events-none"
                aria-hidden="true"
              >
                search
              </mat-icon>
              <input
                type="search"
                [formControl]="fieldSearchControl"
                placeholder="Search Metrics & Columns..."
                aria-label="Search metrics and columns"
                class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest pl-8 pr-gutter-sm py-gutter-xs text-body-sm text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/60 focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
            </label>

            <!-- Metrics -->
            <div class="flex flex-col gap-gutter-xs">
              <div class="flex items-center justify-between">
                <span class="text-label-md text-light-on-surface dark:text-dark-on-surface">Metrics</span>
                <span class="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {{ filteredMetrics().length }}
                </span>
              </div>
              <ul class="flex flex-col gap-gutter-xs">
                @for (m of filteredMetrics(); track m) {
                  <li>
                    <button
                      type="button"
                      (click)="selectMetric(m)"
                      [class]="
                        chart().metric === m
                          ? 'w-full flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded bg-light-surface-container dark:bg-dark-surface-container-high border border-light-primary/50 dark:border-dark-primary/50 text-body-sm text-left cursor-pointer'
                          : 'w-full flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded bg-light-surface-container-lowest dark:bg-dark-surface-container mui-elevation-1 hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high text-body-sm text-left cursor-pointer'
                      "
                    >
                      <span class="font-mono text-mono-sm text-light-primary dark:text-dark-primary">fx</span>
                      <span class="font-mono text-mono-sm truncate">{{ m }}</span>
                    </button>
                  </li>
                }
              </ul>
            </div>

            <!-- Columns -->
            <div class="flex flex-col gap-gutter-xs">
              <div class="flex items-center justify-between">
                <span class="text-label-md text-light-on-surface dark:text-dark-on-surface">Columns</span>
                <span class="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {{ filteredColumns().length }}
                </span>
              </div>
              <ul class="flex flex-col gap-gutter-xs">
                @for (col of filteredColumns(); track col.name) {
                  <li>
                    <button
                      type="button"
                      (click)="selectColumn(col)"
                      [class]="
                        chart().groupBy === col.name || chart().xColumn === col.name || chart().timeColumn === col.name
                          ? 'w-full flex items-center justify-between px-gutter-sm py-gutter-xs rounded bg-light-surface-container dark:bg-dark-surface-container-high border border-light-secondary/50 dark:border-dark-secondary/50 text-body-sm cursor-pointer'
                          : 'w-full flex items-center justify-between px-gutter-sm py-gutter-xs rounded bg-light-surface-container-lowest dark:bg-dark-surface-container mui-elevation-1 hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high text-body-sm cursor-pointer'
                      "
                    >
                      <span class="inline-flex items-center gap-gutter-xs min-w-0">
                        @if (col.kind === 'time') {
                          <mat-icon class="text-[14px] text-light-secondary dark:text-dark-secondary shrink-0" aria-hidden="true">
                            schedule
                          </mat-icon>
                        } @else if (col.kind === 'num') {
                          <span class="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">#</span>
                        } @else {
                          <span class="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">ABC</span>
                        }
                        <span class="truncate">{{ col.name }}</span>
                      </span>
                      <span class="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                        {{ col.shortType }}
                      </span>
                    </button>
                  </li>
                }
              </ul>
            </div>
          </div>
        </aside>

        <!-- Pane 2: Data & Customize Inspector -->
        @if (!controlsCollapsed()) {
          <section
            aria-label="Data and Customize"
            class="w-full lg:w-80 shrink-0 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-b lg:border-b-0 lg:border-r border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg overflow-y-auto max-h-[calc(100vh-8rem)]"
          >
            <app-chart-inspector
              [chart]="chart()"
              [columns]="currentTable()?.columns ?? []"
              [metrics]="dataset()?.metrics ?? []"
              [saving]="saving()"
              (chartChange)="onInspectorChange($event)"
              (runClicked)="runQuery()"
              (saveClicked)="saveAndReturn()"
            />
          </section>
        }

        <!-- Pane 3: Chart Canvas + Collapsible Bottom Data Drawer -->
        <section aria-label="Visualization workspace" class="flex-1 min-w-0 p-gutter-lg flex flex-col gap-gutter-md">
          <div class="bg-light-surface-container-lowest dark:bg-dark-surface-container-low rounded mui-elevation-2 flex flex-col overflow-hidden">
            <!-- Live Chart Viewport -->
            <div class="flex flex-col">
              <div class="flex items-center justify-between px-gutter-lg pt-gutter-md">
                <div class="flex flex-col">
                  <span class="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                    {{ chart().title }}
                  </span>
                  <span class="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {{ chart().subtitle }}
                  </span>
                </div>
                <a
                  [routerLink]="
                    dashboardId()
                      ? (chartId() ? ['/sql', dashboardId(), chartId()] : ['/sql', dashboardId()])
                      : ['/']
                  "
                  title="Run in SQL Lab / View Query"
                  aria-label="View SQL Query"
                  class="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded border border-light-primary/40 dark:border-dark-primary/40 bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-primary dark:text-dark-primary hover:bg-light-surface-container-low transition-colors duration-100 whitespace-nowrap"
                >
                  <mat-icon class="text-[16px]" aria-hidden="true">code</mat-icon>
                  <span class="text-label-sm uppercase tracking-wider">SQL Lab</span>
                </a>
              </div>

              <div class="px-gutter-lg pb-gutter-lg pt-gutter-sm">
                <app-chart-canvas [config]="chart()" [ariaLabel]="chart().title" />
              </div>
            </div>

            <!-- Bottom Collapsible Data Drawer -->
            <div class="border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col">
              <div class="px-gutter-lg py-gutter-xs bg-light-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
                <div class="flex items-center gap-gutter-lg">
                  <button
                    type="button"
                    (click)="drawerExpanded.set(!drawerExpanded())"
                    [attr.aria-expanded]="drawerExpanded()"
                    class="inline-flex items-center gap-gutter-xs text-light-on-surface dark:text-dark-on-surface cursor-pointer"
                  >
                    <mat-icon class="text-[18px]" aria-hidden="true">
                      {{ drawerExpanded() ? 'expand_more' : 'chevron_right' }}
                    </mat-icon>
                    <span class="text-label-md uppercase tracking-wider">Data</span>
                  </button>

                  <div role="tablist" aria-label="Data drawer views" class="flex gap-gutter-md">
                    <button
                      type="button"
                      role="tab"
                      [attr.aria-selected]="drawerTab() === 'results'"
                      (click)="setDrawerTab('results')"
                      [class]="
                        drawerTab() === 'results'
                          ? 'py-gutter-xs border-b-2 border-light-primary dark:border-dark-primary text-light-primary dark:text-dark-primary text-label-sm uppercase tracking-wider cursor-pointer'
                          : 'py-gutter-xs border-b-2 border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant text-label-sm uppercase tracking-wider cursor-pointer'
                      "
                    >
                      View Results
                    </button>
                    <button
                      type="button"
                      role="tab"
                      [attr.aria-selected]="drawerTab() === 'samples'"
                      (click)="setDrawerTab('samples')"
                      [class]="
                        drawerTab() === 'samples'
                          ? 'py-gutter-xs border-b-2 border-light-primary dark:border-dark-primary text-light-primary dark:text-dark-primary text-label-sm uppercase tracking-wider cursor-pointer'
                          : 'py-gutter-xs border-b-2 border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant text-label-sm uppercase tracking-wider cursor-pointer'
                      "
                    >
                      View Samples
                    </button>
                  </div>
                </div>

                <div class="flex items-center gap-gutter-sm">
                  <span class="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {{ filteredRows().length }} rows returned
                  </span>
                  <input
                    type="search"
                    [formControl]="tableSearchControl"
                    placeholder="Search..."
                    aria-label="Search results"
                    class="w-40 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest px-gutter-sm py-gutter-xs text-body-sm focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                </div>
              </div>

              @if (drawerExpanded()) {
                <div class="overflow-x-auto max-h-72">
                  @if (!activeTableResult().ok && activeTableResult().error) {
                    <div class="p-gutter-md bg-light-error-container text-light-on-error-container text-body-sm font-mono">
                      {{ activeTableResult().error }}
                    </div>
                  } @else {
                    <table class="w-full text-left border-collapse tabular-nums">
                      <thead>
                        <tr class="border-b border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant bg-light-surface-container-low/40 dark:bg-dark-surface-container">
                          @for (col of activeTableResult().columns; track col; let last = $last) {
                            <th
                              [class]="
                                last && isNumericColumn(col)
                                  ? 'py-gutter-xs px-gutter-lg text-label-sm text-right'
                                  : 'py-gutter-xs px-gutter-lg text-label-sm'
                              "
                            >
                              {{ col }}
                            </th>
                          }
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-light-outline-variant dark:divide-dark-outline-variant font-mono text-mono-sm">
                        @for (row of filteredRows(); track $index) {
                          <tr class="hover:bg-light-surface-container-low/40 dark:hover:bg-dark-surface-container/40">
                            @for (col of activeTableResult().columns; track col) {
                              <td
                                [class]="
                                  isNumericColumn(col)
                                    ? 'py-gutter-xs px-gutter-lg text-right'
                                    : 'py-gutter-xs px-gutter-lg'
                                "
                              >
                                {{ formatCell(row[col]) }}
                              </td>
                            }
                          </tr>
                        }
                      </tbody>
                    </table>
                  }
                </div>
              }
            </div>
          </div>
        </section>
      </main>
    </div>
  `,
})
export class VisualizationBuilder {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly workspace = inject(WorkspaceService);
  private readonly sqlEngine = inject(SqlEngineService);
  private readonly chartDraft = inject(ChartDraftService);

  readonly dashboardId = signal<string>('');
  readonly chartId = signal<string | null>(null);
  readonly dashboard = computed(() => this.workspace.getDashboard(this.dashboardId()));
  readonly chart = signal<ChartConfig>(this.chartDraft.loadForRoute('', null));

  readonly controlsCollapsed = signal<boolean>(false);
  readonly drawerExpanded = signal<boolean>(true);
  readonly drawerTab = signal<'results' | 'samples'>('results');
  readonly savedFeedback = signal<boolean>(false);
  readonly saving = signal<boolean>(false);

  readonly fieldSearchControl = new FormControl<string>('', { nonNullable: true });
  readonly fieldSearch = signal<string>('');
  readonly tableSearchControl = new FormControl<string>('', { nonNullable: true });
  readonly tableSearch = signal<string>('');

  readonly queryResult = signal<SqlQueryResult>({
    ok: false,
    columns: [],
    rows: [],
    executionMs: 0,
    rowCount: 0,
  });

  readonly sampleResult = signal<SqlQueryResult>({
    ok: false,
    columns: [],
    rows: [],
    executionMs: 0,
    rowCount: 0,
  });

  readonly dataset = computed(() => this.sqlEngine.getDataset(this.chart().datasetId));
  readonly currentTable = computed(() => {
    const ds = this.dataset();
    if (!ds) return undefined;
    return ds.tables.find((t) => t.name === this.chart().tableName) ?? ds.tables[0];
  });

  readonly filteredMetrics = computed(() => {
    const q = this.fieldSearch().trim().toLowerCase();
    const list = this.dataset()?.metrics ?? [];
    return q ? list.filter((m) => m.toLowerCase().includes(q)) : list;
  });

  readonly filteredColumns = computed(() => {
    const q = this.fieldSearch().trim().toLowerCase();
    const cols = this.currentTable()?.columns ?? [];
    return q ? cols.filter((c) => c.name.toLowerCase().includes(q)) : cols;
  });

  readonly activeTableResult = computed(() =>
    this.drawerTab() === 'samples' ? this.sampleResult() : this.queryResult(),
  );

  readonly filteredRows = computed(() => {
    const q = this.tableSearch().trim().toLowerCase();
    const rows = this.activeTableResult().rows;
    if (!q) return rows;
    return rows.filter((row) =>
      Object.values(row).some((val) => String(val).toLowerCase().includes(q)),
    );
  });

  private querySeq = 0;

  constructor() {
    this.route.paramMap.subscribe((params) => {
      const dId =
        params.get('dashboardId') ?? this.workspace.dashboards()[0]?.id ?? '';
      const cId = params.get('chartId');
      this.dashboardId.set(dId);
      this.chartId.set(cId);
      void this.initForRoute(dId, cId);
    });

    this.fieldSearchControl.valueChanges.subscribe((v) => this.fieldSearch.set(v));
    this.tableSearchControl.valueChanges.subscribe((v) => this.tableSearch.set(v));
  }

  private async initForRoute(dId: string, cId: string | null): Promise<void> {
    if (dId) {
      await this.workspace.ensureDashboardLoaded(dId);
    }
    const dash = this.workspace.getDashboard(dId);
    const datasetId = dash?.datasetId || this.workspace.availableDatasets()[0]?.id || '';
    const ds = datasetId ? await this.sqlEngine.ensureDatasetSchema(datasetId) : null;

    const loaded = this.chartDraft.loadForRoute(dId, cId);
    if (ds && !loaded.tableName && ds.defaultTable) {
      const firstTable = ds.tables[0];
      const timeCol = firstTable?.columns.find((c) => c.kind === 'time')?.name ?? '';
      const groupCol = firstTable?.columns.find((c) => c.kind === 'str')?.name ?? '';
      const metric = ds.metrics[0] ?? 'COUNT(*)';
      loaded.datasetId = ds.id;
      loaded.tableName = ds.defaultTable;
      loaded.timeColumn = timeCol;
      loaded.xColumn = timeCol || groupCol;
      loaded.groupBy = groupCol;
      loaded.metric = metric;
      loaded.yColumns = [this.sqlEngine.parseMetricToSpec(metric)];
      loaded.sqlQuery = this.sqlEngine.buildSqlFromBuilder({
        chartType: loaded.chartType,
        tableName: ds.defaultTable,
        xColumn: loaded.xColumn,
        timeColumn: timeCol,
        timeGrain: loaded.timeGrain,
        timeRange: loaded.timeRange,
        metric,
        yColumns: loaded.yColumns,
        groupBy: groupCol,
        sortDirection: loaded.sortDirection,
        rowLimit: loaded.rowLimit,
        isTimeX: Boolean(timeCol),
      });
    }

    this.chart.set(loaded);
    if (loaded.sqlQuery) {
      await this.executeCurrentChartQuery(loaded);
    }
  }

  onInspectorChange(change: ChartInspectorChange): void {
    const updated = this.patchChart(change.patch);
    if (change.rebuildSql) {
      this.rebuildSqlAndRun(updated);
    } else if (change.rederiveOnly) {
      const derived = this.sqlEngine.deriveChartSeriesFromResult(
        updated,
        this.queryResult(),
      );
      this.patchChart({
        categories: derived.categories,
        yCategories: derived.yCategories,
        rawValues: derived.rawValues,
        outliers: derived.outliers,
        series: derived.series,
      });
    }
  }

  async setDrawerTab(tab: 'results' | 'samples'): Promise<void> {
    this.drawerTab.set(tab);
    if (tab === 'samples') {
      const res = await this.sqlEngine.getSampleRowsAsync(
        this.chart().datasetId,
        this.chart().tableName,
        12,
      );
      this.sampleResult.set(res);
    }
  }

  onTableChange(event: Event): void {
    const tableName = (event.target as HTMLSelectElement).value;
    const tbl = this.dataset()?.tables.find((t) => t.name === tableName);
    const timeColumn = tbl?.columns.find((c) => c.kind === 'time')?.name ?? '';
    const groupBy = tbl?.columns.find((c) => c.kind === 'str')?.name ?? '';
    const firstNum = tbl?.columns.find((c) => c.kind === 'num')?.name;
    const metric = firstNum ? `SUM(${firstNum})` : 'COUNT(*)';
    const updated = this.patchChart({
      tableName,
      timeColumn,
      xColumn: timeColumn || groupBy,
      groupBy,
      metric,
      yColumns: [this.sqlEngine.parseMetricToSpec(metric)],
    });
    this.rebuildSqlAndRun(updated);
  }

  selectMetric(metric: string): void {
    const yAxisFormat = metric.includes('latency')
      ? 'hours'
      : metric.includes('COUNT')
        ? 'count'
        : 'currency_k';
    const updated = this.patchChart({
      metric,
      yColumns: [this.sqlEngine.parseMetricToSpec(metric)],
      yAxisFormat,
    });
    this.rebuildSqlAndRun(updated);
  }

  selectColumn(col: DatasetColumn): void {
    if (col.kind === 'time') {
      const updated = this.patchChart({ timeColumn: col.name, xColumn: col.name });
      this.rebuildSqlAndRun(updated);
      return;
    }
    if (col.kind === 'str' || col.kind === 'uuid') {
      const updated = this.patchChart({ groupBy: col.name });
      this.rebuildSqlAndRun(updated);
      return;
    }
    if (col.kind === 'num') {
      const updated = this.patchChart({
        metric: `SUM(${col.name})`,
        yColumns: [{ agg: 'SUM', column: col.name }],
      });
      this.rebuildSqlAndRun(updated);
    }
  }

  runQuery(): void {
    void this.executeCurrentChartQuery(this.chart());
  }

  resetToNewChart(): void {
    const updated = this.patchChart({
      id: `chart-${Date.now()}`,
      persisted: false,
      title: 'Untitled Chart',
    });
    void this.executeCurrentChartQuery(updated);
  }

  saveToLibrary(): void {
    this.workspace.saveChartToLibrary(this.chart());
    this.savedFeedback.set(true);
    setTimeout(() => this.savedFeedback.set(false), 1800);
  }

  async saveAndReturn(): Promise<void> {
    if (this.saving() || !this.dashboardId()) return;
    this.saving.set(true);
    try {
      const current = this.chart();
      const saved = await this.workspace.saveChartToDashboardAsync(
        this.dashboardId(),
        current,
      );
      this.workspace.saveChartToLibrary(saved);
      this.chartDraft.clear();
      void this.router.navigate(['/dashboard', this.dashboardId()]);
    } finally {
      this.saving.set(false);
    }
  }

  isNumericColumn(colName: string): boolean {
    const first = this.activeTableResult().rows[0];
    if (!first) return false;
    const val = first[colName];
    if (typeof val === 'number') return true;
    return typeof val === 'string' && val.trim() !== '' && !Number.isNaN(Number(val));
  }

  formatCell(val: SqlCellValue): string {
    if (val === undefined || val === null) return '—';
    if (typeof val === 'number') {
      return val.toLocaleString('en-US', {
        minimumFractionDigits: Number.isInteger(val) ? 0 : 2,
        maximumFractionDigits: 2,
      });
    }
    return String(val);
  }

  private patchChart(partial: Partial<ChartConfig>): ChartConfig {
    const next: ChartConfig = { ...this.chart(), ...partial };
    this.chart.set(next);
    this.chartDraft.updateDraft(next);
    return next;
  }

  private rebuildSqlAndRun(base: ChartConfig): void {
    const cols = this.currentTable()?.columns ?? [];
    const xCol = base.xColumn || base.timeColumn;
    const isTimeX = cols.some((c) => c.name === xCol && c.kind === 'time');

    const sqlQuery = this.sqlEngine.buildSqlFromBuilder({
      chartType: base.chartType,
      tableName: base.tableName,
      xColumn: xCol,
      timeColumn: base.timeColumn,
      timeGrain: base.timeGrain,
      timeRange: base.timeRange,
      metric: base.metric,
      yColumns: base.yColumns,
      zColumn: base.zColumn,
      groupBy: base.groupBy,
      sortDirection: base.sortDirection,
      rowLimit: base.rowLimit,
      isTimeX,
    });
    const updated = this.patchChart({
      sqlQuery,
      subtitle: `${base.timeRange} · ${base.groupBy ? 'Split by ' + base.groupBy : 'Total'} · ${base.metric}`,
    });
    void this.executeCurrentChartQuery(updated);
  }

  private async executeCurrentChartQuery(config: ChartConfig): Promise<void> {
    const seq = ++this.querySeq;
    const derived = await this.sqlEngine.deriveChartSeriesFromConfigAsync(config);
    if (seq !== this.querySeq) return;
    this.queryResult.set(derived.sqlResult);
    this.patchChart({
      categories: derived.categories,
      yCategories: derived.yCategories,
      rawValues: derived.rawValues,
      outliers: derived.outliers,
      series: derived.series,
    });
  }
}
