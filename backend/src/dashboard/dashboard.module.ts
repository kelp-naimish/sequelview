import { Module } from '@nestjs/common';
import { DashboardService } from './dashboard.service.js';
import { DashboardController } from './dashboard.controller.js';
import { SequelizeModule } from '@nestjs/sequelize';
import { Dashboard } from '../../models/dashboard.model.js';

@Module({
  imports: [SequelizeModule.forFeature([Dashboard])],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
