import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { DashboardModule } from './dashboard/dashboard.module.js';
import {SequelizeModule} from "@nestjs/sequelize";
import { QueryEngineModule } from './query-engine/query-engine.module.js';
import { VizualizationModule } from './vizualization/vizualization.module.js';

@Module({
  imports: [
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
    SequelizeModule.forRoot({
      dialect: 'postgres',
      host: 'localhost',
      port: 5432,
      username: 'postgres',
      password: 'postgres',
      database: 'netflix',
      autoLoadModels: true,
      synchronize: true,
    }),
    SequelizeModule.forRoot({
      dialect: 'postgres',
      host: 'localhost',
      port: 5432,
      username: 'postgres',
      password: 'postgres',
      database: 'ecommerce',
      autoLoadModels: true,
      synchronize: true,
    }),
    SequelizeModule.forRoot({
      dialect: 'postgres',
      host: 'localhost',
      port: 5432,
      username: 'postgres',
      password: 'postgres',
      database: 'student_performance',
      autoLoadModels: true,
      synchronize: true,
    }),
    SequelizeModule.forRoot({
      dialect: 'postgres',
      host: 'localhost',
      port: 5432,
      username: 'postgres',
      password: 'postgres',
      database: 'zomato',
      autoLoadModels: true,
      synchronize: true,
    }),
    DashboardModule,
    QueryEngineModule,
    VizualizationModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
