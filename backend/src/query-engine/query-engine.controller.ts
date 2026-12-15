import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { QueryEngineService } from './query-engine.service.js';
import { RunQueryDto } from './dto/ run-query.dto.js';

@Controller('dashboard/:dashboardId/vizualization/:vizualizationId/query')
export class QueryEngineController {
  constructor(private readonly queryEngineService: QueryEngineService) {}

  @Post()
  executeQuery(@Body('query') dto: RunQueryDto){
    return this.queryEngineService.runQuery(dto);
  }
}
