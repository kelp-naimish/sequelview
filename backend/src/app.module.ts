import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { DashboardModule } from './dashboard/dashboard.module.js';
import {SequelizeModule} from "@nestjs/sequelize";
import { VizualizationModule } from './vizualization/vizualization.module.js';

@Module({
  imports: [
    // 1. Primary app database (stores dashboards & visualizations)
    SequelizeModule.forRoot({
      dialect: 'postgres',
      host: 'localhost',
      port: 5432,
      username: 'postgres',
      password: 'postgres',
      database: 'sequelview',
      autoLoadModels: true,
      synchronize: true,
    }),
    DashboardModule,
    VizualizationModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
