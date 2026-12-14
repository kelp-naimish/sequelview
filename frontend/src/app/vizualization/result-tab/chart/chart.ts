import { Component, Input, OnChanges } from '@angular/core';
import { ChartConstructorType, HighchartsChartComponent } from 'highcharts-angular';

export type ChartType = 'column' | 'areaspline' | 'pie';

@Component({
  selector: 'app-chart',
  templateUrl: './chart.html',
  styleUrls: ['./chart.css'],
  imports: [HighchartsChartComponent],
})
export class ChartComponent implements OnChanges {
  @Input() chartType: ChartType = 'column';
  @Input() darkMode = true;
  @Input() showLegend = true;
  @Input() stacked = false;

  chartOptions: Highcharts.Options = {};
  chartConstructor: ChartConstructorType = 'chart';

  ngOnChanges(): void {
    const colors = this.darkMode
      ? ['#B7C4FF', '#89CEFF']
      : ['#0037B0', '#006591'];
    const categories = ['Dec 1', 'Dec 2', 'Dec 3', 'Dec 4', 'Dec 5', 'Dec 6', 'Dec 7'];
    const series: Highcharts.SeriesOptionsType[] =
      this.chartType === 'pie'
        ? [
            {
              type: 'pie',
              name: 'Settlement volume',
              data: [
                { name: 'ACH Batch', y: 1_473_245.1 },
                { name: 'Fedwire', y: 908_532.6 },
              ],
            },
          ]
        : [
            {
              type: this.chartType,
              name: 'ACH Batch',
              data: [184000, 212000, 198000, 224000, 241000, 194000, 218000],
            },
            {
              type: this.chartType,
              name: 'Fedwire',
              data: [112000, 128000, 119000, 134000, 149000, 121000, 143000],
            },
          ];

    this.chartOptions = {
      chart: {
        type: this.chartType,
        backgroundColor: 'transparent',
        height: 340,
        style: { fontFamily: '"Instrument Sans", sans-serif' },
      },
      title: { text: undefined },
      credits: { enabled: false },
      colors,
      xAxis:
        this.chartType === 'pie'
          ? undefined
          : {
              categories,
              lineColor: this.darkMode ? '#434655' : '#C4C5D7',
              labels: { style: { color: this.darkMode ? '#C4C5D7' : '#434655' } },
            },
      yAxis:
        this.chartType === 'pie'
          ? undefined
          : {
              title: { text: undefined },
              min: 0,
              gridLineColor: this.darkMode ? '#1B2B3F' : '#E0E1F4',
              gridLineDashStyle: 'Dash',
              labels: {
                style: { color: this.darkMode ? '#C4C5D7' : '#434655' },
                formatter() {
                  return `$${Number(this.value) / 1000}k`;
                },
              },
            },
      tooltip: { shared: this.chartType !== 'pie', valuePrefix: '$' },
      legend: {
        enabled: this.showLegend,
        itemStyle: { color: this.darkMode ? '#D3E4FE' : '#0B1C30', fontWeight: '500' },
      },
      plotOptions: {
        column: {
          borderRadius: 4,
          borderWidth: 0,
          stacking: this.stacked ? 'normal' : undefined,
        },
        areaspline: {
          stacking: this.stacked ? 'normal' : undefined,
          fillOpacity: 0.18,
        },
        pie: {
          borderWidth: 0,
          dataLabels: { enabled: true, format: '{point.name}: ${point.y:,.0f}' },
        },
      },
      series,
    };
  }
}
