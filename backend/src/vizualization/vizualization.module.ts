import { Module } from '@nestjs/common';
import { VizualizationService } from './vizualization.service.js';
import { VizualizationController } from './vizualization.controller.js';

@Module({
  controllers: [VizualizationController],
  providers: [VizualizationService],
})
export class VizualizationModule {}
