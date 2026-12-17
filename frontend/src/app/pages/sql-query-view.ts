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
  DatasetTable,
  SqlCellValue,
  SqlQueryResult,
} from '../models/sequelview.models';

@Component({
  selector: 'app-sql-query-view',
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
        <!-- Pane 1: Chart Source (Tables & Columns) -->
        <aside
          class="w-full lg:w-64 shrink-0 bg-light-surface-container-low dark:bg-dark-surface-container-low border-b lg:border-b-0 lg:border-r border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-lg"
        >
          <div class="flex items-center justify-between gap-gutter-sm">
            <div class="flex flex-col min-w-0">
              <h2 class="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">Chart Source</h2>
              <span class="font-mono text-mono-sm text-light-secondary dark:text-dark-secondary truncate">
                {{ chart().datasetId || 'No dataset' }}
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

          <div class="flex flex-col gap-gutter-lg">
            <label class="relative flex items-center">
              <mat-icon
                class="text-[16px] text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-gutter-sm pointer-events-none"
                aria-hidden="true"
              >
                search
              </mat-icon>
              <input
                type="search"
                [formControl]="schemaSearchControl"
                placeholder="Search tables & columns..."
                aria-label="Search tables and columns"
                class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest pl-8 pr-gutter-sm py-gutter-xs text-body-sm text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/60 focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
            </label>

            <div class="flex flex-col gap-gutter-md">
              @for (table of filteredTables(); track table.name) {
                <div class="bg-light-surface-container-lowest dark:bg-dark-surface-container rounded mui-elevation-1 p-gutter-md flex flex-col gap-gutter-sm">
                  <button
                    type="button"
                    (click)="toggleTableExpand(table.name)"
                    class="flex items-center justify-between w-full text-left cursor-pointer"
                  >
                    <span class="flex items-center gap-gutter-xs">
                      <mat-icon
                        [class]="
                          isTableExpanded(table.name)
                            ? 'text-[16px] text-light-primary dark:text-dark-primary'
                            : 'text-[16px] text-light-on-surface-variant dark:text-dark-on-surface-variant'
                        "
                        aria-hidden="true"
                      >
                        table_chart
                      </mat-icon>
                      <span class="text-label-md font-semibold">{{ table.name }}</span>
                    </span>
                    <span class="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      {{ table.columns.length }} cols
                    </span>
                  </button>

                  @if (isTableExpanded(table.name)) {
                    <ul class="flex flex-col gap-gutter-xs">
                      @for (col of table.columns; track col.name) {
                        <li>
                          <button
                            type="button"
                            (click)="loadSampleTableQuery(table, col.name)"
                            title="Click to preview table / column in SQL"
                            class="w-full flex items-center justify-between px-gutter-sm py-gutter-xs rounded bg-light-surface-container-low dark:bg-dark-surface-container-high hover:bg-light-surface-container dark:hover:bg-dark-surface-container-highest cursor-pointer text-left"
                          >
                            <span class="inline-flex items-center gap-gutter-xs text-body-sm min-w-0">
                              <mat-icon class="text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0" aria-hidden="true">
                                drag_indicator
                              </mat-icon>
                              <span class="truncate">{{ col.name }}</span>
                            </span>
                            <span class="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                              {{ col.sqlType }}
                            </span>
                          </button>
                        </li>
                      }
                    </ul>
                  }
                </div>
              }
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
              (runClicked)="runSql()"
              (saveClicked)="saveAndReturn()"
            />
          </section>
        }

        <!-- Pane 3: SQL Query & Chart Canvas -->
        <section aria-label="Visualization workspace" class="flex-1 min-w-0 p-gutter-lg flex flex-col">
          <div class="flex-1 bg-light-surface-container-lowest dark:bg-dark-surface-container-low rounded mui-elevation-2 flex flex-col overflow-hidden">
            <!-- Workspace Header Bar -->
            <div class="px-gutter-lg py-gutter-sm bg-light-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
              <div role="tablist" aria-label="Visualization workspace views" class="inline-flex gap-gutter-md">
                <button
                  type="button"
                  role="tab"
                  [attr.aria-selected]="workspaceTab() === 'chart'"
                  (click)="workspaceTab.set('chart')"
                  [class]="
                    workspaceTab() === 'chart'
                      ? 'inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs border-b-2 border-light-primary dark:border-dark-primary text-light-primary dark:text-dark-primary cursor-pointer'
                      : 'inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs border-b-2 border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface cursor-pointer'
                  "
                >
                  <mat-icon class="text-[16px]" aria-hidden="true">bar_chart</mat-icon>
                  <span class="text-label-md uppercase tracking-wider">Chart</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  [attr.aria-selected]="workspaceTab() === 'sql'"
                  (click)="workspaceTab.set('sql')"
                  [class]="
                    workspaceTab() === 'sql'
                      ? 'inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs border-b-2 border-light-primary dark:border-dark-primary text-light-primary dark:text-dark-primary cursor-pointer'
                      : 'inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs border-b-2 border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface cursor-pointer'
                  "
                >
                  <mat-icon class="text-[16px]" aria-hidden="true">code</mat-icon>
                  <span class="text-label-md uppercase tracking-wider">SQL Query</span>
                </button>
              </div>

              <div class="flex items-center gap-gutter-sm">
                @if (queryResult().ok) {
                  <span class="font-mono text-mono-sm text-success bg-success-container px-gutter-sm py-gutter-xs rounded-full tabular-nums">
                    200 OK · {{ queryResult().executionMs }}ms · {{ queryResult().rowCount }} rows
                  </span>
                } @else if (queryResult().error) {
                  <span class="font-mono text-mono-sm text-light-on-error-container bg-light-error-container px-gutter-sm py-gutter-xs rounded-full">
                    SQL Error
                  </span>
                }

                <button
                  type="button"
                  (click)="runSql()"
                  class="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary mui-elevation-2 hover:bg-light-primary-container transition-colors duration-100 whitespace-nowrap cursor-pointer"
                >
                  <mat-icon class="text-[16px]" aria-hidden="true">play_arrow</mat-icon>
                  <span class="text-label-md uppercase tracking-wider">Run Query</span>
                </button>
              </div>
            </div>

            @if (workspaceTab() === 'chart') {
              <div role="tabpanel" class="flex-1 p-gutter-xl flex flex-col gap-gutter-md">
                <div class="flex items-center justify-between gap-gutter-md">
                  <div class="flex flex-col gap-gutter-xs">
                    <h2 class="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                      {{ chart().title }}
                    </h2>
                    <span class="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {{ chart().subtitle }}
                    </span>
                  </div>
                  <span class="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Highcharts · {{ chart().chartType }}
                  </span>
                </div>

                <app-chart-canvas [config]="chart()" [ariaLabel]="chart().title" />
              </div>
            } @else {
              <div role="tabpanel" class="flex-1 p-gutter-lg flex flex-col gap-gutter-md">
                <div class="flex flex-col gap-gutter-xs">
                  <div class="flex items-center justify-between">
                    <span class="text-label-md text-light-on-surface dark:text-dark-on-surface">SQL Query</span>
                    <span class="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {{ chart().datasetId }}
                    </span>
                  </div>
                  <textarea
                    [formControl]="sqlControl"
                    aria-label="SQL Query Editor"
                    rows="8"
                    class="w-full p-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-lowest font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none resize-y"
                  ></textarea>
                </div>

                @if (!queryResult().ok && queryResult().error) {
                  <div class="p-gutter-md rounded bg-light-error-container text-light-on-error-container text-body-sm font-mono">
                    {{ queryResult().error }}
                  </div>
                }

                <!-- Query Results -->
                <div class="flex-1 border border-light-outline-variant dark:border-dark-outline-variant rounded mui-elevation-1 overflow-hidden flex flex-col">
                  <div class="px-gutter-lg py-gutter-sm bg-light-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
                    <div class="flex items-center gap-gutter-sm">
                      <span class="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">Query Results</span>
                      <span class="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {{ queryResult().rowCount }} rows · {{ queryResult().columns.length }} columns
                      </span>
                    </div>
                    <a
                      [routerLink]="
                        dashboardId()
                          ? (chartId()
                              ? ['/dashboard', dashboardId(), 'vizualization', chartId()]
                              : ['/dashboard', dashboardId(), 'vizualization'])
                          : ['/vizualization']
                      "
                      class="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary mui-elevation-2 hover:bg-light-primary-container transition-colors duration-100 whitespace-nowrap"
                    >
                      <mat-icon class="text-[16px]" aria-hidden="true">bar_chart</mat-icon>
                      <span class="text-label-md uppercase tracking-wider">Create Chart</span>
                    </a>
                  </div>

                  <div class="flex-1 overflow-x-auto bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest max-h-80">
                    @if (queryResult().rows.length === 0) {
                      <div class="p-gutter-xl text-center text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        No rows returned. Adjust your SQL query and click Run Query.
                      </div>
                    } @else {
                      <table class="w-full text-left border-collapse tabular-nums">
                        <thead>
                          <tr class="border-b border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant bg-light-surface-container-low/50 dark:bg-dark-surface-container/50">
                            @for (col of queryResult().columns; track col) {
                              <th
                                [class]="
                                  isNumericColumn(col)
                                    ? 'py-gutter-xs px-gutter-lg text-label-md text-right'
                                    : 'py-gutter-xs px-gutter-lg text-label-md'
                                "
                              >
                                {{ col }}
                              </th>
                            }
                          </tr>
                        </thead>
                        <tbody class="divide-y divide-light-outline-variant dark:divide-dark-outline-variant font-mono text-mono-sm">
                          @for (row of queryResult().rows; track $index) {
                            <tr class="hover:bg-light-surface-container-low/40 dark:hover:bg-dark-surface-container/40">
                              @for (col of queryResult().columns; track col) {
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
                </div>
              </div>
            }
          </div>
        </section>
      </main>
    </div>
  `,
})
export class SqlQueryView {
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
  readonly workspaceTab = signal<'chart' | 'sql'>('sql');
  readonly savedFeedback = signal<boolean>(false);
  readonly saving = signal<boolean>(false);
  readonly expandedTables = signal<Record<string, boolean>>({});

  readonly schemaSearchControl = new FormControl<string>('', { nonNullable: true });
  readonly schemaSearch = signal<string>('');
  readonly sqlControl = new FormControl<string>('', { nonNullable: true });

  readonly queryResult = signal<SqlQueryResult>({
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

  readonly filteredTables = computed(() => {
    const q = this.schemaSearch().trim().toLowerCase();
    const tables = this.dataset()?.tables ?? [];
    if (!q) return tables;
    return tables.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.columns.some((c) => c.name.toLowerCase().includes(q)),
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

    this.schemaSearchControl.valueChanges.subscribe((v) => this.schemaSearch.set(v));
  }

  private async initForRoute(dId: string, cId: string | null): Promise<void> {
    if (dId) {
      await this.workspace.ensureDashboardLoaded(dId);
    }
    const dash = this.workspace.getDashboard(dId);
    const datasetId = dash?.datasetId || this.workspace.availableDatasets()[0]?.id || '';
    const ds = datasetId ? await this.sqlEngine.ensureDatasetSchema(datasetId) : null;
    if (ds && ds.tables.length > 0) {
      this.expandedTables.update((prev) => ({
        ...prev,
        [ds.tables[0].name]: true,
      }));
    }

    const loaded = this.chartDraft.loadForRoute(dId, cId);
    this.chart.set(loaded);
    this.sqlControl.setValue(loaded.sqlQuery, { emitEvent: false });
    if (loaded.sqlQuery) {
      await this.runSqlWith(loaded.sqlQuery);
    }
  }

  onInspectorChange(change: ChartInspectorChange): void {
    const updated = this.patchChart(change.patch);
    if (change.rebuildSql) {
      const cols = this.currentTable()?.columns ?? [];
      const xCol = updated.xColumn || updated.timeColumn;
      const isTimeX = cols.some((c) => c.name === xCol && c.kind === 'time');
      const sqlQuery = this.sqlEngine.buildSqlFromBuilder({
        chartType: updated.chartType,
        tableName: updated.tableName,
        xColumn: xCol,
        timeColumn: updated.timeColumn,
        timeGrain: updated.timeGrain,
        timeRange: updated.timeRange,
        metric: updated.metric,
        yColumns: updated.yColumns,
        zColumn: updated.zColumn,
        groupBy: updated.groupBy,
        sortDirection: updated.sortDirection,
        rowLimit: updated.rowLimit,
        isTimeX,
      });
      this.sqlControl.setValue(sqlQuery);
      void this.runSqlWith(sqlQuery);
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

  toggleTableExpand(name: string): void {
    this.expandedTables.update((prev) => ({ ...prev, [name]: !prev[name] }));
  }

  isTableExpanded(name: string): boolean {
    return Boolean(this.expandedTables()[name]);
  }

  loadSampleTableQuery(table: DatasetTable, colName: string): void {
    const firstMetric = this.dataset()?.metrics[0] ?? 'COUNT(*)';
    const timeCol = table.columns.find((c) => c.kind === 'time')?.name;
    const nextSql = timeCol
      ? `SELECT\n  date_trunc('day', ${timeCol}) AS day,\n  ${colName},\n  ${firstMetric} AS metric_value\nFROM ${table.name}\nGROUP BY 1, 2\nORDER BY 1 DESC;`
      : `SELECT\n  ${colName},\n  ${firstMetric} AS metric_value\nFROM ${table.name}\nGROUP BY 1\nORDER BY 2 DESC\nLIMIT 25;`;
    this.sqlControl.setValue(nextSql);
    this.patchChart({ tableName: table.name, sqlQuery: nextSql });
    void this.runSqlWith(nextSql);
  }

  runSql(): void {
    void this.runSqlWith(this.sqlControl.getRawValue());
  }

  resetToNewChart(): void {
    this.patchChart({
      id: `chart-${Date.now()}`,
      persisted: false,
      title: 'Untitled Chart',
    });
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
    const first = this.queryResult().rows[0];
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

  private async runSqlWith(sqlQuery: string): Promise<void> {
    const seq = ++this.querySeq;
    const updated = this.patchChart({ sqlQuery });
    const derived = await this.sqlEngine.deriveChartSeriesFromConfigAsync(updated);
    if (seq !== this.querySeq) return;
    this.queryResult.set(derived.sqlResult);
    if (derived.sqlResult.ok) {
      this.patchChart({
        categories: derived.categories,
        yCategories: derived.yCategories,
        rawValues: derived.rawValues,
        outliers: derived.outliers,
        series: derived.series,
      });
    }
  }

  private patchChart(partial: Partial<ChartConfig>): ChartConfig {
    const next: ChartConfig = { ...this.chart(), ...partial };
    this.chart.set(next);
    this.chartDraft.updateDraft(next);
    return next;
  }
}
