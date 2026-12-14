import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ChartComponent, ChartType } from './result-tab/chart/chart';
import { TableChartComponent, TableChartRow } from './result-tab/table-chart/table-chart';
import { ThemeService } from '../theme.service';

@Component({
  imports: [FormsModule, ChartComponent, TableChartComponent],
  selector: 'app-vizualization',
  styleUrl: './vizualization.css',
  templateUrl: './vizualization.html',
})
export class Vizualization {
  readonly theme = inject(ThemeService);
  sourceCollapsed = false;
  inspectorCollapsed = false;
  drawerCollapsed = false;
  showSamples = false;
  showLegend = true;
  stacked = false;
  activeInspectorTab: 'data' | 'customize' = 'data';
  chartType: ChartType = 'column';
  chartTitle = 'Daily Settlement Volume by Rail';
  sourceSearch = '';
  resultsSearch = '';
  timeColumn = 'settled_at';
  timeGrain = 'day';
  timeRange = 'Last 14 days';
  rowLimit = '1000';
  queryStatus = '14 rows · 42ms';
  notice = '';

  readonly chartTypes: { value: ChartType; label: string; icon: string }[] = [
    { value: 'column', label: 'Column', icon: 'bar_chart' },
    { value: 'areaspline', label: 'Spline', icon: 'show_chart' },
    { value: 'pie', label: 'Pie', icon: 'pie_chart' },
  ];

  readonly metrics = ['SUM(amount_usd)', 'COUNT(*)', 'AVG(latency_hrs)'];

  readonly columns = [
    { name: 'settled_at', type: 'time', icon: 'schedule' },
    { name: 'amount_usd', type: 'num', icon: '#' },
    { name: 'rail_type', type: 'str', icon: 'ABC' },
    { name: 'merchant_id', type: 'uuid', icon: 'ABC' },
    { name: 'status', type: 'str', icon: 'ABC' },
    { name: 'currency', type: 'str', icon: 'ABC' },
  ];

  readonly resultRows: TableChartRow[] = [
    { railType: 'ACH Batch', settlementDay: '2026-12-07', amountUsd: 218420 },
    { railType: 'Fedwire', settlementDay: '2026-12-07', amountUsd: 142910.5 },
    { railType: 'ACH Batch', settlementDay: '2026-12-06', amountUsd: 194105.25 },
    { railType: 'Fedwire', settlementDay: '2026-12-06', amountUsd: 121340 },
    { railType: 'ACH Batch', settlementDay: '2026-12-05', amountUsd: 241080.75 },
    { railType: 'Fedwire', settlementDay: '2026-12-05', amountUsd: 149210 },
    { railType: 'ACH Batch', settlementDay: '2026-12-04', amountUsd: 224690.1 },
    { railType: 'Fedwire', settlementDay: '2026-12-04', amountUsd: 134550.4 },
    { railType: 'ACH Batch', settlementDay: '2026-12-03', amountUsd: 198320 },
    { railType: 'Fedwire', settlementDay: '2026-12-03', amountUsd: 119480.6 },
    { railType: 'ACH Batch', settlementDay: '2026-12-02', amountUsd: 212150 },
    { railType: 'Fedwire', settlementDay: '2026-12-02', amountUsd: 128740.3 },
    { railType: 'ACH Batch', settlementDay: '2026-12-01', amountUsd: 184900 },
    { railType: 'Fedwire', settlementDay: '2026-12-01', amountUsd: 112300.8 },
  ];

  get filteredMetrics(): string[] {
    const search = this.sourceSearch.trim().toLowerCase();
    return this.metrics.filter((metric) => metric.toLowerCase().includes(search));
  }

  get filteredColumns(): typeof this.columns {
    const search = this.sourceSearch.trim().toLowerCase();
    return this.columns.filter((column) =>
      `${column.name} ${column.type}`.toLowerCase().includes(search),
    );
  }


  newChart(): void {
    this.chartTitle = 'Untitled Chart';
    this.notice = '';
  }

  runQuery(): void {
    this.queryStatus = '14 rows · 38ms';
    this.notice = 'Query completed successfully';
  }

  notify(message: string): void {
    this.notice = message;
  }
}
