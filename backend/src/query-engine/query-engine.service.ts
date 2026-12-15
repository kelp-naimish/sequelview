import { BadRequestException, Injectable } from '@nestjs/common';
import { RunQueryDto } from './dto/ run-query.dto.js';
import { DatasetPoolService } from '../database/dataset-pool.service.js';

@Injectable()
export class QueryEngineService {

  constructor(private datasetPoolService: DatasetPoolService){}

  async runQuery(dto: RunQueryDto){
    try {
      const result = await this.datasetPoolService.executeQuery(
        dto.datasetId,
        dto.sql,
        dto.limit,
      );

      // Response shaping belongs in the service, not the controller
      return {
        rows: result.rows,
        fields: result.fields.map((f) => f.name),
        rowCount: result.rowCount,
      };
    } catch (error) {
      // Translate Postgres SQL syntax/permission errors into clean HTTP 400s
      if (error.code) {
        throw new BadRequestException(error.message);
      }
      throw error;
    }
  }
}
