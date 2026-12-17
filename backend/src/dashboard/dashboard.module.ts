import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Dashboard } from '../models/dashboard.model.js';
import { Vizualization } from '../models/vizualization.model.js';
import { VizualizationModule } from '../vizualization/vizualization.module.js';
import { DashboardController } from './dashboard.controller.js';
import { DashboardService } from './dashboard.service.js';

@Module({
  imports: [SequelizeModule.forFeature([Dashboard, Vizualization]), VizualizationModule],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
