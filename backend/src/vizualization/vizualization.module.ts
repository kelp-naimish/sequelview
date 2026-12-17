import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Vizualization } from '../models/vizualization.model.js';
import { DatasetController } from './dataset.controller.js';
import { DatasetPoolService } from './dataset-pool.service.js';
import { VizualizationController } from './vizualization.controller.js';
import { VizualizationService } from './vizualization.service.js';

@Module({
  imports: [SequelizeModule.forFeature([Vizualization])],
  controllers: [VizualizationController, DatasetController],
  providers: [VizualizationService, DatasetPoolService],
  exports: [DatasetPoolService, VizualizationService],
})
export class VizualizationModule {}
