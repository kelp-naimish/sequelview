import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  imports: [RouterLink],
  selector: 'app-dashboard-chart-card',
  styleUrl: './dashboard-chart-card.css',
  templateUrl: './dashboard-chart-card.html',
})
export class DashboardChartCard {
  @Input({ required: true }) title = '';
  @Input() subtitle = '';
}
