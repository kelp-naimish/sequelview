import { Module, OnModuleInit } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { SequelizeModule } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { DashboardModule } from './dashboard/dashboard.module.js';
import { VizualizationModule } from './vizualization/vizualization.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    // 1. Primary app database (stores dashboards & visualizations)
    SequelizeModule.forRoot({
      dialect: 'postgres',
      host: process.env.APP_DB_HOST || 'localhost',
      port: Number(process.env.APP_DB_PORT) || 5432,
      username: process.env.APP_DB_USER || 'postgres',
      password: process.env.APP_DB_PASSWORD || 'postgres',
      database: process.env.APP_DB_NAME || 'sequelview',
      autoLoadModels: true,
      synchronize: true,
      ...(process.env.DB_SSL === 'true'
        ? { dialectOptions: { ssl: { require: true, rejectUnauthorized: false } } }
        : {}),
    }),
    DashboardModule,
    VizualizationModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule implements OnModuleInit {
  constructor(private readonly sequelize: Sequelize) {}

  async onModuleInit(): Promise<void> {
    await this.sequelize.query(`
      ALTER TABLE IF EXISTS "dashboard"
        ADD COLUMN IF NOT EXISTS "description" TEXT DEFAULT '',
        ADD COLUMN IF NOT EXISTS "isFavorite" BOOLEAN NOT NULL DEFAULT false,
        ADD COLUMN IF NOT EXISTS "userId" UUID;

      ALTER TABLE IF EXISTS "vizualization"
        ADD COLUMN IF NOT EXISTS "position" INTEGER NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW();
    `);
  }
}
