import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';

export interface TableChartRow {
  railType: string;
  settlementDay: string;
  amountUsd: number;
}

interface SampleRow {
  settledAt: string;
  railType: string;
  amountUsd: number;
}

@Component({
  selector: 'app-table',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './table-chart.html',
  styleUrl: './table-chart.css',
})
export class TableChartComponent {
  @Input() rows: TableChartRow[] = [];
  @Input() searchTerm = '';
  @Input() showSamples = false;

  readonly sampleRows: SampleRow[] = [
    { settledAt: '2026-12-07 14:32:18', railType: 'ACH Batch', amountUsd: 18450.25 },
    { settledAt: '2026-12-07 14:27:04', railType: 'Fedwire', amountUsd: 72400 },
    { settledAt: '2026-12-07 13:58:41', railType: 'ACH Batch', amountUsd: 12680.5 },
    { settledAt: '2026-12-07 13:41:12', railType: 'Fedwire', amountUsd: 38900 },
    { settledAt: '2026-12-07 13:15:53', railType: 'ACH Batch', amountUsd: 9200 },
  ];

  get filteredRows(): TableChartRow[] {
    const search = this.searchTerm.trim().toLowerCase();
    return this.rows.filter((row) =>
      `${row.railType} ${row.settlementDay} ${row.amountUsd}`.toLowerCase().includes(search),
    );
  }

  get filteredSampleRows(): SampleRow[] {
    const search = this.searchTerm.trim().toLowerCase();
    return this.sampleRows.filter((row) =>
      `${row.railType} ${row.settledAt} ${row.amountUsd}`.toLowerCase().includes(search),
    );
  }
}
