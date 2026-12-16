import {
  Injectable,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { Pool, QueryResult } from 'pg';

interface DatasetConfig {
  id: number;
  name: string;
  dbName: string;
}

@Injectable()
export class DatasetPoolService implements OnModuleInit, OnModuleDestroy {
  private readonly pools = new Map<number, Pool>();

  // Map numeric IDs to your PostgreSQL databases
  private readonly datasets: DatasetConfig[] = [
    { id: 1, name: 'Netflix Titles', dbName: 'netflix'},
    { id: 2, name: 'Ecommerce Shopping', dbName: 'ecommerce'},
    { id: 3, name: 'Student Performance', dbName: 'student_performance'},
    { id: 4, name: 'Zomato Orders', dbName: 'zomato'}
  ];

  onModuleInit() {
    for (const dataset of this.datasets) {
      const pool = new Pool({
        host: process.env.DATASET_DB_HOST || '127.0.0.1',
        port: Number(process.env.DATASET_DB_PORT) || 5432,
        database: dataset.dbName,
        user: 'readonly_viewer',
        password: process.env.READONLY_DB_PASSWORD,
        max: 5, // Keep max connections modest per pool
        options: '-c default_transaction_read_only=on -c statement_timeout=5000',
      });

      this.pools.set(dataset.id, pool);
    }
  }

  async executeQuery(
    datasetId: number,
    sql: string,
    limit = 1000,
  ): Promise<QueryResult> {
    const pool = this.pools.get(datasetId);

    if (!pool) {
      throw new NotFoundException(`Dataset with ID ${datasetId} not found`);
    }

    const sanitizedSql = sql.trim().replace(/;+$/, '');
    const safeLimit = Math.min(Math.max(1, Number(limit) || 1000), 5000);
    const boundedQuery = `SELECT * FROM (${sanitizedSql}) AS user_subquery LIMIT ${safeLimit}`;

    return pool.query(boundedQuery);
  }

  getAvailableDatasets() {
    return this.datasets.map(({ id, name }) => ({ id, name }));
  }

  async onModuleDestroy() {
    for (const pool of this.pools.values()) {
      await pool.end();
    }
  }
}
