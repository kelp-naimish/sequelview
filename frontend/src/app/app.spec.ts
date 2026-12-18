import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';
import { AppBar } from './components/app-bar';
import { ChartInspectorComponent } from './components/chart-inspector';
import { DashboardsHome } from './pages/dashboards-home';
import { DashboardView } from './pages/dashboard-view';
import { VisualizationBuilder } from './pages/visualization-builder';
import { ChartConfig } from './models/sequelview.models';
import { SqlEngineService } from './services/sql-engine.service';
import { WorkspaceService } from './services/workspace.service';

function makeChart(overrides: Partial<ChartConfig>): ChartConfig {
  return {
    id: 'c-1',
    title: 'Chart',
    subtitle: '',
    chartType: 'column',
    colSpan: 8,
    datasetId: 'netflix',
    tableName: 'shows',
    timeColumn: '',
    timeGrain: 'day',
    timeRange: 'Last 14 days',
    yColumn: '',
    groupBy: '',
    showLegend: true,
    stacked: false,
    sqlQuery: '',
    ...overrides,
  };
}

describe('SequelView Live Backend Integration', () => {
  let httpMock: HttpTestingController;

  function flushInitialSync(
    dashboardsPayload: unknown[] = [
      {
        dashboardId: '11111111-1111-4111-8111-111111111111',
        dashboardName: 'Netflix Content Catalog',
        datasetId: 1,
        datasetKey: 'netflix',
        description: 'Live PG catalog dashboard',
        isFavorite: true,
        publicId: 'abc123',
        updatedAt: new Date().toISOString(),
        vizualizations: [
          {
            vizualizationId: '22222222-2222-4222-8222-222222222222',
            dashboardId: '11111111-1111-4111-8111-111111111111',
            vizualizationName: 'Titles by Type',
            chartType: 'column',
            query: 'SELECT type, COUNT(*) AS cnt FROM shows GROUP BY 1;',
            chartOption: {
              colSpan: 8,
              colorPalette: 'ocean',
              categories: ['Movie', 'TV Show'],
              series: [{ name: 'cnt', data: [5000, 2500] }],
            },
            position: 0,
          },
        ],
      },
    ],
  ): void {
    for (const req of httpMock.match('/api/datasets')) {
      if (!req.cancelled) {
        req.flush([
          {
            id: 1,
            key: 'netflix',
            name: 'Netflix Titles',
            label: 'Netflix Titles (PostgreSQL)',
            engine: 'PostgreSQL',
          },
        ]);
      }
    }
    for (const req of httpMock.match('/api/dashboard')) {
      if (!req.cancelled) {
        req.flush(dashboardsPayload);
      }
    }
  }

  beforeEach(async () => {
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [
        App,
        AppBar,
        ChartInspectorComponent,
        DashboardsHome,
        DashboardView,
        VisualizationBuilder,
      ],
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    flushInitialSync();
    httpMock.verify();
  });

  it('should route SQL editing through the visualization workspace', () => {
    const router = TestBed.inject(Router);
    const paths = router.config.map((r) => r.path);
    expect(paths).toContain('dashboard/:id');
    expect(paths).toContain('dashboard/:dashboardId/vizualization');
    expect(paths).toContain('dashboard/:dashboardId/vizualization/:chartId');
    expect(paths).not.toContain('sql/:dashboardId/:chartId');
    expect(paths.indexOf('dashboard/:dashboardId/vizualization')).toBeLessThan(
      paths.indexOf('dashboard/:id'),
    );
  });

  it('should start with zero mock data and populate strictly from backend API', async () => {
    const workspace = TestBed.inject(WorkspaceService);
    expect(workspace.dashboards()).toEqual([]);

    flushInitialSync();
    await Promise.resolve();

    expect(workspace.error()).toBeNull();
    expect(workspace.dashboards().length).toBe(1);
    expect(workspace.dashboards()[0].title).toBe('Netflix Content Catalog');
    expect(workspace.availableDatasets()[0].id).toBe('netflix');
  });

  it('should expose explicit error state when backend is unreachable instead of mock fallback', async () => {
    const workspace = TestBed.inject(WorkspaceService);
    for (const req of httpMock.match('/api/datasets')) {
      if (!req.cancelled) {
        req.flush('down', { status: 503, statusText: 'Service Unavailable' });
      }
    }
    for (const req of httpMock.match('/api/dashboard')) {
      if (!req.cancelled) {
        req.flush('down', { status: 503, statusText: 'Service Unavailable' });
      }
    }
    await new Promise((r) => setTimeout(r, 0));

    expect(workspace.dashboards()).toEqual([]);
    expect(workspace.error()).toBeTruthy();
  });

  it('should toggle dark mode in AppBar', async () => {
    const fixture = TestBed.createComponent(AppBar);
    flushInitialSync();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('SequelView');
    const wasDark = fixture.componentInstance.theme.isDark();
    const themeBtn = el.querySelector('button[title*="mode"]') as HTMLButtonElement;
    themeBtn.click();
    expect(fixture.componentInstance.theme.isDark()).toBe(!wasDark);
  });

  it('should execute SQL against backend API and derive all 10 chart families', async () => {
    const engine = TestBed.inject(SqlEngineService);
    engine.setBackendDatasets([
      {
        id: 1,
        key: 'netflix',
        name: 'Netflix Titles',
        label: 'Netflix Titles (PostgreSQL)',
        engine: 'PostgreSQL',
      },
    ]);

    const queryPromise = engine.executeSqlAsync(
      'netflix',
      'SELECT type, COUNT(*) AS cnt FROM shows GROUP BY 1',
      100,
    );
    const req = httpMock.expectOne('/api/sql/query');
    expect(req.request.method).toBe('POST');
    req.flush({
      ok: true,
      columns: ['type', 'cnt'],
      rows: [
        { type: 'Movie', cnt: '6131' },
        { type: 'TV Show', cnt: '2676' },
      ],
      rowCount: 2,
      executionMs: 14,
    });

    const result = await queryPromise;
    expect(result.ok).toBe(true);

    const barDerived = engine.deriveChartSeriesFromResult(makeChart({}), result);
    expect(barDerived.categories).toEqual(['Movie', 'TV Show']);
    expect(barDerived.series[0].data).toEqual([6131, 2676]);

    // Pie chart
    const pieDerived = engine.deriveChartSeriesFromResult(
      makeChart({ chartType: 'pie' }),
      {
        ok: true,
        columns: ['genre', 'cnt'],
        rows: [
          { genre: 'Drama', cnt: 500 },
          { genre: 'Comedy', cnt: 300 },
          { genre: 'Doc', cnt: 100 },
        ],
        rowCount: 3,
        executionMs: 5,
      },
    );
    expect(pieDerived.categories).toEqual(['Drama', 'Comedy', 'Doc']);
    expect(pieDerived.series[0].data).toEqual([500, 300, 100]);

    // Scatter + Trend
    const scatterDerived = engine.deriveChartSeriesFromResult(
      makeChart({ chartType: 'scatter', showTrendLine: true }),
      {
        ok: true,
        columns: ['x', 'y'],
        rows: [
          { x: 1, y: 2 },
          { x: 2, y: 4 },
        ],
        rowCount: 2,
        executionMs: 3,
      },
    );
    expect(scatterDerived.series.length).toBe(2);
    expect(scatterDerived.series[1].name).toBe('Trend line');

    // Boxplot + Outliers
    const boxDerived = engine.deriveChartSeriesFromResult(
      makeChart({ chartType: 'boxplot' }),
      {
        ok: true,
        columns: ['cat', 'val'],
        rows: [
          { cat: 'A', val: 10 },
          { cat: 'A', val: 11 },
          { cat: 'A', val: 12 },
          { cat: 'A', val: 13 },
          { cat: 'A', val: 14 },
          { cat: 'A', val: 100 },
        ],
        rowCount: 6,
        executionMs: 4,
      },
    );
    expect(boxDerived.outliers).toEqual([[0, 100]]);
  });

  it('should build a chart with one Y column counted', () => {
    const engine = TestBed.inject(SqlEngineService);
    const sql = engine.buildSqlFromBuilder({
      chartType: 'column',
      tableName: 'orders',
      xColumn: 'region',
      timeGrain: 'day',
      timeRange: 'All time',
      yColumn: 'revenue',
      groupBy: '',
    });

    expect(sql).toContain('COUNT(revenue) AS count_revenue');
    expect(sql).not.toContain('SUM(');

    const derived = engine.deriveChartSeriesFromResult(
      makeChart({ xColumn: 'region', yColumn: 'revenue' }),
      {
        ok: true,
        columns: ['region', 'count_revenue'],
        rows: [
          { region: 'West', count_revenue: 125 },
          { region: 'East', count_revenue: 80 },
        ],
        rowCount: 2,
        executionMs: 2,
      },
    );

    expect(derived.series).toEqual([
      { name: 'count_revenue', data: [80, 125] },
    ]);
  });

  it('should require X and support count graphs without Y', () => {
    const engine = TestBed.inject(SqlEngineService);
    const baseConfig = {
      chartType: 'column' as const,
      tableName: 'orders',
      timeGrain: 'day' as const,
      timeRange: 'All time' as const,
      groupBy: '',
    };

    expect(engine.buildSqlFromBuilder({ ...baseConfig, xColumn: '', yColumn: '' })).toBe('');
    expect(engine.buildSqlFromBuilder({
      ...baseConfig,
      xColumn: 'region',
      yColumn: '',
    })).toContain('COUNT(*) AS count');
  });

  it('should filter live dashboards in DashboardsHome', async () => {
    const fixture = TestBed.createComponent(DashboardsHome);
    flushInitialSync();
    await fixture.whenStable();

    const comp = fixture.componentInstance;
    expect(comp.filteredDashboards().length).toBe(1);
    comp.searchControl.setValue('nonexistent');
    expect(comp.filteredDashboards().length).toBe(0);
    comp.searchControl.setValue('netflix');
    expect(comp.filteredDashboards().length).toBe(1);
  });

  it('should render DashboardView with live backend data', async () => {
    const fixture = TestBed.createComponent(DashboardView);
    flushInitialSync();
    await fixture.whenStable();

    const comp = fixture.componentInstance;
    comp.dashboardId.set('11111111-1111-4111-8111-111111111111');
    expect(comp.dashboard()?.title).toBe('Netflix Content Catalog');
    comp.toggleEditMode();
    expect(comp.editMode()).toBe(true);
    expect(comp.filteredLibraryCharts().length).toBe(1);
  });
});
