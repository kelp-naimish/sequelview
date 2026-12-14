import { Component, ViewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DashboardChartCard } from './dashboard-chart-card/dashboard-chart-card';

@Component({
  imports: [DashboardChartCard, RouterLink],
  selector: 'app-dashboard',
  styleUrl: './dashboard.css',
  templateUrl: './dashboard.html',
})
export class Dashboard {
  @ViewChild('shareDialog') private shareDialog?: { showModal: () => void; close: () => void };

  readonly shareUrl = 'https://sequelview.io/dashboard/s/pub_8f3a1c92';
  readonly bars = [92, 108, 82, 116, 128, 74, 62, 120, 132, 106, 124, 138, 98, 130];
  readonly xLabels = [
    { x: 76,  label: 'Nov 25'},
    { x: 196, label: 'Nov 28'},
    { x: 316, label: 'Dec 1' },
    { x: 436, label: 'Dec 4' },
    { x: 556, label: 'Dec 7' },
  ];
  readonly rails = [
    { name: 'ACH Batch', share: '54.2%', amount: '$2.61M', width: '54.2%', color: 'ach' },
    { name: 'Fedwire', share: '31.8%', amount: '$1.53M', width: '31.8%', color: 'wire' },
    { name: 'Instant Card', share: '14.0%', amount: '$0.67M', width: '14%', color: 'card' },
  ];
  readonly savedCharts = [
    { name: 'Daily Settlement Volume by Rail', icon: 'bar_chart' },
    { name: 'Volume by Rail', icon: 'pie_chart' },
    { name: 'Settlement Latency Trend', icon: 'show_chart' },
  ];

  isFavorite = true;
  editMode = false;
  menuOpen = false;
  autoRefresh = false;
  paletteSearch = '';
  notice = '';

  get filteredCharts(): typeof this.savedCharts {
    const search = this.paletteSearch.trim().toLowerCase();
    return this.savedCharts.filter((chart) => chart.name.toLowerCase().includes(search));
  }

  toggleFavorite(): void {
    this.isFavorite = !this.isFavorite;
  }

  openShareDialog(): void {
    this.shareDialog?.showModal();
  }

  closeShareDialog(): void {
    this.shareDialog?.close();
  }

  copyShareLink(): void {
    navigator.clipboard
      .writeText(this.shareUrl)
      .then(() => {
        this.notice = 'Dashboard link copied.';
        this.closeShareDialog();
      })
      .catch(() => {
        this.notice = 'Could not copy the dashboard link. Check clipboard permissions.';
      });
  }

  toggleEditMode(): void {
    this.editMode = !this.editMode;
  }

  refreshCharts(): void {
    this.menuOpen = false;
    this.notice = 'Charts refreshed just now.';
  }

  toggleAutoRefresh(): void {
    this.autoRefresh = !this.autoRefresh;
    this.menuOpen = false;
    this.notice = `Auto-refresh ${this.autoRefresh ? 'enabled' : 'disabled'}.`;
  }

  printDashboard(): void {
    this.menuOpen = false;
    window.print();
  }

  copyEmbedUrl(): void {
    this.menuOpen = false;
    navigator.clipboard
      .writeText(this.shareUrl)
      .then(() => (this.notice = 'Embed URL copied.'))
      .catch(() => (this.notice = 'Could not copy the embed URL. Check clipboard permissions.'));
  }

  updatePaletteSearch(event: Event): void {
    this.paletteSearch = (event.target as HTMLInputElement).value;
  }
}
