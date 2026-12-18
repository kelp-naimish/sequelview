import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { DatasetPoolService } from './dataset-pool.service.js';
import { RunQueryDto } from './dto/run-query.dto.js';

@Controller()
export class DatasetController {
  constructor(private readonly datasetPoolService: DatasetPoolService) {}

  @Get('datasets')
  listDatasets() {
    return this.datasetPoolService.getAvailableDatasets();
  }

  @Get('datasets/:datasetId/schema')
  getSchema(@Param('datasetId') datasetIdParam: string) {
    return this.datasetPoolService.getDatasetSchema(
      this.datasetPoolService.resolveDatasetIdOrThrow(datasetIdParam),
    );
  }

  @Get('datasets/:datasetId/tables/:tableName/samples')
  getSamples(
    @Param('datasetId') datasetIdParam: string,
    @Param('tableName') tableName: string,
    @Query('limit') limit?: string,
  ) {
    return this.datasetPoolService.getSampleRows(
      this.datasetPoolService.resolveDatasetIdOrThrow(datasetIdParam),
      tableName,
      limit ? Number(limit) : 12,
    );
  }

  @Post('sql/query')
  runSql(@Body() runQueryDto: RunQueryDto) {
    return this.datasetPoolService.executeQuery(
      runQueryDto.datasetId,
      runQueryDto.sql,
      runQueryDto.limit,
    );
  }
}
