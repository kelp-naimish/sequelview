import { Routes } from '@angular/router';
import { DashboardsHome } from './pages/dashboards-home';
import { DashboardView } from './pages/dashboard-view';
import { VisualizationBuilder } from './pages/visualization-builder';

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
    path: 'dashboard/:dashboardId/vizualization',
    component: VisualizationBuilder,
  },
  {
    path: 'dashboard/:dashboardId/vizualization/:chartId',
    component: VisualizationBuilder,
  },
  {
    path: 'dashboard/:id',
    component: DashboardView,
  },
  {
    path: '**',
    component: DashboardsHome,
  },
];
