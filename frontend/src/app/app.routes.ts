import { Routes } from '@angular/router';
import { DashboardsHome } from './pages/dashboards-home';
import { DashboardView } from './pages/dashboard-view';
import { VisualizationBuilder } from './pages/visualization-builder';
import { SqlQueryView } from './pages/sql-query-view';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    component: DashboardsHome,
  },
  {
    path: 'dashboard',
    component: DashboardsHome,
  },
  {
    path: 'dashboard/s/:publicId',
    component: DashboardView,
  },
  {
    path: 'dashboard/:id',
    component: DashboardView,
  },
  {
    path: 'dashboard/:dashboardId/vizualization/:chartId',
    component: VisualizationBuilder,
  },
  {
    path: 'sql/:dashboardId/:chartId',
    component: SqlQueryView,
  },
  {
    path: '**',
    component: DashboardsHome,
  },
];
