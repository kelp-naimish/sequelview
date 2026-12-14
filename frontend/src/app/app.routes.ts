import { Routes } from '@angular/router';
import {Vizualization} from './vizualization/vizualization';
import { App } from './app';
import { Dashboard } from './dashboard/dashboard';

export const routes: Routes = [
  {
    path: 'vizualization',
    component: Vizualization
  },
  {
    path: 'dashboard/:id',
    component: Dashboard
  }
];
