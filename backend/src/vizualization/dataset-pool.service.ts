import {
  BadRequestException,
  Injectable,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { Pool } from 'pg';

export interface DatasetConfig {
  id: number;
  key: string;
  name: string;
  dbName: string;
}

export interface SchemaColumnInfo {
  name: string;
  sqlType: string;
  shortType: 'time' | 'num' | 'str' | 'uuid';
  kind: 'time' | 'num' | 'str' | 'uuid';
}

export interface SchemaTableInfo {
  name: string;
  columns: SchemaColumnInfo[];
}

export interface SqlExecutionResult {
  ok: boolean;
  error?: string;
  columns: string[];
  rows: Record<string, unknown>[];
  rowCount: number;
  executionMs: number;
}

@Injectable()
export class DatasetPoolService implements OnModuleInit, OnModuleDestroy {
  private readonly pools = new Map<number, Pool>();

  private readonly datasets: DatasetConfig[] = [
    { id: 1, key: 'netflix', name: 'Netflix Titles', dbName: 'netflix' },
    { id: 2, key: 'ecommerce', name: 'Ecommerce Shopping', dbName: 'ecommerce' },
    { id: 3, key: 'student', name: 'Student Performance', dbName: 'student_performance' },
    { id: 4, key: 'zomato', name: 'Zomato Orders', dbName: 'zomato' },
  ];

  onModuleInit() {
    for (const dataset of this.datasets) {
      this.pools.set(
        dataset.id,
        new Pool({
          host: process.env.DATASET_DB_HOST || '127.0.0.1',
          port: Number(process.env.DATASET_DB_PORT) || 5432,
          database: dataset.dbName,
          user: process.env.READONLY_DB_USER || 'readonly_viewer',
          password: process.env.READONLY_DB_PASSWORD || 'readonly_viewer',
          max: 5,
          options: '-c default_transaction_read_only=on -c statement_timeout=5000',
          ...(process.env.DB_SSL === 'true'
            ? { ssl: { rejectUnauthorized: false } }
            : {}),
        }),
      );
    }
  }

  async onModuleDestroy() {
    await Promise.all(Array.from(this.pools.values(), (pool) => pool.end()));
  }

  resolveDatasetId(idOrKey: number | string): number | null {
    const raw = String(idOrKey).trim().toLowerCase();
    if (!raw) return null;
    return (
      this.datasets.find(
        (d) =>
          String(d.id) === raw ||
          d.key === raw ||
          d.dbName === raw ||
          d.name.toLowerCase() === raw,
      )?.id ?? null
    );
  }

  resolveDatasetIdOrThrow(idOrKey: number | string): number {
    const id = this.resolveDatasetId(idOrKey);
    if (!id) throw new NotFoundException(`Dataset "${idOrKey}" not found`);
    return id;
  }

  getDatasetConfig(datasetId: number): DatasetConfig | undefined {
    return this.datasets.find((d) => d.id === datasetId);
  }

  getAvailableDatasets() {
    return this.datasets.map(({ id, key, name }) => ({
      id,
      key,
      name,
      label: `${name} (PostgreSQL)`,
      engine: 'PostgreSQL',
    }));
  }

  async executeQuery(
    datasetId: number,
    sql: string,
    limit = 1000,
  ): Promise<SqlExecutionResult> {
    const pool = this.getPool(datasetId);
    const sanitizedSql = sql.trim().replace(/;+$/, '');

    if (!sanitizedSql) {
      return this.errorResult('Query cannot be empty. Enter a SELECT statement.');
    }
    if (!/^(SELECT|WITH)\b/i.test(sanitizedSql) || sanitizedSql.includes(';')) {
      return this.errorResult('Only single read-only SELECT or WITH queries are permitted.');
    }

    const safeLimit = Math.min(Math.max(1, Number(limit) || 1000), 5000);
    return this.runSql(pool, `SELECT * FROM (${sanitizedSql}) AS user_subquery LIMIT ${safeLimit}`);
  }

  async getDatasetSchema(datasetId: number): Promise<{
    dataset: { id: number; key: string; name: string; engine: string };
    tables: SchemaTableInfo[];
    metrics: string[];
  }> {
    const config = this.getDatasetConfig(datasetId);
    const pool = this.getPool(datasetId);
    if (!config) {
      throw new NotFoundException(`Dataset with ID ${datasetId} not found`);
    }

    const result = await pool.query<{
      table_name: string;
      column_name: string;
      data_type: string;
      udt_name: string;
    }>(
      `SELECT table_name, column_name, data_type, udt_name
       FROM information_schema.columns
       WHERE table_schema = 'public'
       ORDER BY table_name, ordinal_position`,
    );

    const tableMap = new Map<string, SchemaColumnInfo[]>();
    const numericCols: string[] = [];

    for (const row of result.rows) {
      const kind = this.classifyPgType(row.data_type, row.udt_name);
      const cols = tableMap.get(row.table_name) ?? [];
      cols.push({
        name: row.column_name,
        sqlType: row.udt_name || row.data_type,
        shortType: kind,
        kind,
      });
      tableMap.set(row.table_name, cols);
      if (kind === 'num' && numericCols.length < 2) {
        numericCols.push(row.column_name);
      }
    }

    const tables = Array.from(tableMap.entries(), ([name, columns]) => ({ name, columns }));
    const metrics = Array.from(
      new Set([
        ...numericCols.map((c) => `SUM(${c})`),
        'COUNT(*)',
        ...numericCols.map((c) => `AVG(${c})`),
      ]),
    );

    return {
      dataset: { id: config.id, key: config.key, name: config.name, engine: 'PostgreSQL' },
      tables,
      metrics,
    };
  }

  async getSampleRows(
    datasetId: number,
    tableName: string,
    limit = 12,
  ): Promise<SqlExecutionResult> {
    const pool = this.getPool(datasetId);
    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(tableName)) {
      throw new BadRequestException('Invalid table name');
    }

    const safeLimit = Math.min(Math.max(1, Number(limit) || 12), 100);
    return this.runSql(pool, `SELECT * FROM "${tableName}" LIMIT $1`, [safeLimit]);
  }

  private getPool(datasetId: number): Pool {
    const pool = this.pools.get(datasetId);
    if (!pool) {
      throw new NotFoundException(`Dataset with ID ${datasetId} not found`);
    }
    return pool;
  }

  private async runSql(
    pool: Pool,
    query: string,
    params?: unknown[],
  ): Promise<SqlExecutionResult> {
    const start = Date.now();
    try {
      const result = await pool.query(query, params);
      return {
        ok: true,
        columns: result.fields.map((f) => f.name),
        rows: result.rows as Record<string, unknown>[],
        rowCount: result.rowCount ?? result.rows.length,
        executionMs: Date.now() - start,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Query execution failed';
      return this.errorResult(message, Date.now() - start);
    }
  }

  private errorResult(error: string, executionMs = 0): SqlExecutionResult {
    return { ok: false, error, columns: [], rows: [], rowCount: 0, executionMs };
  }

  private classifyPgType(dataType: string, udtName: string): SchemaColumnInfo['kind'] {
    const t = `${dataType} ${udtName}`.toLowerCase();
    if (t.includes('uuid')) return 'uuid';
    if (t.includes('date') || t.includes('time')) return 'time';
    if (/int|numeric|decimal|double|real|float/.test(t)) return 'num';
    return 'str';
  }
}
