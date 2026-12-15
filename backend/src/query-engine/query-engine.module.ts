import { Module } from '@nestjs/common';
import { QueryEngineService } from './query-engine.service.js';
import { QueryEngineController } from './query-engine.controller.js';

@Module({
  controllers: [QueryEngineController],
  providers: [QueryEngineService],
})
export class QueryEngineModule {}
