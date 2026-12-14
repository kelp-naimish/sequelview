import { Component } from '@angular/core';
import { ChartComponent } from './chart/chart';
import { TableChartComponent } from './table-chart/table-chart';

@Component({
  imports: [ChartComponent, TableChartComponent],
  selector: 'result-tab',
  styleUrl: './result-tab.css',
  templateUrl: './result-tab.html',
})
export class ResultTab {}
