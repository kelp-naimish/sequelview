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
      const pool = new Pool({
        host: process.env.DATASET_DB_HOST || '127.0.0.1',
        port: Number(process.env.DATASET_DB_PORT) || 5432,
        database: dataset.dbName,
        user: process.env.READONLY_DB_USER || 'readonly_viewer',
        password: process.env.READONLY_DB_PASSWORD || 'readonly_viewer',
        max: 5,
        options: '-c default_transaction_read_only=on -c statement_timeout=5000',
      });

      this.pools.set(dataset.id, pool);
    }
  }

  resolveDatasetId(idOrKey: number | string): number | null {
    if (typeof idOrKey === 'number' && this.datasets.some((d) => d.id === idOrKey)) {
      return idOrKey;
    }
    const raw = String(idOrKey).trim().toLowerCase();
    const numeric = Number(raw);
    if (!Number.isNaN(numeric) && this.datasets.some((d) => d.id === numeric)) {
      return numeric;
    }
    const found = this.datasets.find(
      (d) => d.key === raw || d.dbName === raw || d.name.toLowerCase() === raw,
    );
    return found?.id ?? null;
  }

  getDatasetConfig(datasetId: number): DatasetConfig | undefined {
    return this.datasets.find((d) => d.id === datasetId);
  }

  async executeQuery(
    datasetId: number,
    sql: string,
    limit = 1000,
  ): Promise<SqlExecutionResult> {
    const start = Date.now();
    const pool = this.pools.get(datasetId);

    if (!pool) {
      throw new NotFoundException(`Dataset with ID ${datasetId} not found`);
    }

    const sanitizedSql = sql.trim().replace(/;+$/, '');
    if (!sanitizedSql) {
      return {
        ok: false,
        error: 'Query cannot be empty. Enter a SELECT statement.',
        columns: [],
        rows: [],
        rowCount: 0,
        executionMs: Date.now() - start,
      };
    }

    if (!/^(SELECT|WITH)\b/i.test(sanitizedSql) || sanitizedSql.includes(';')) {
      return {
        ok: false,
        error: 'Only single read-only SELECT or WITH queries are permitted.',
        columns: [],
        rows: [],
        rowCount: 0,
        executionMs: Date.now() - start,
      };
    }

    const safeLimit = Math.min(Math.max(1, Number(limit) || 1000), 5000);
    const boundedQuery = `SELECT * FROM (${sanitizedSql}) AS user_subquery LIMIT ${safeLimit}`;

    try {
      const result = await pool.query(boundedQuery);
      return {
        ok: true,
        columns: result.fields.map((f) => f.name),
        rows: result.rows as Record<string, unknown>[],
        rowCount: result.rowCount ?? result.rows.length,
        executionMs: Date.now() - start,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Query execution failed';
      return {
        ok: false,
        error: message,
        columns: [],
        rows: [],
        rowCount: 0,
        executionMs: Date.now() - start,
      };
    }
  }

  async getDatasetSchema(datasetId: number): Promise<{
    dataset: { id: number; key: string; name: string; engine: string };
    tables: SchemaTableInfo[];
    metrics: string[];
  }> {
    const config = this.getDatasetConfig(datasetId);
    const pool = this.pools.get(datasetId);
    if (!config || !pool) {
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
      const list = tableMap.get(row.table_name) ?? [];
      list.push({
        name: row.column_name,
        sqlType: row.udt_name || row.data_type,
        shortType: kind,
        kind,
      });
      tableMap.set(row.table_name, list);
      if (kind === 'num' && numericCols.length < 2) {
        numericCols.push(row.column_name);
      }
    }

    const tables: SchemaTableInfo[] = Array.from(tableMap.entries()).map(([name, columns]) => ({
      name,
      columns,
    }));

    const metrics = ['COUNT(*)'];
    for (const numCol of numericCols) {
      metrics.unshift(`SUM(${numCol})`);
      metrics.push(`AVG(${numCol})`);
    }

    return {
      dataset: {
        id: config.id,
        key: config.key,
        name: config.name,
        engine: 'PostgreSQL',
      },
      tables,
      metrics: Array.from(new Set(metrics)),
    };
  }

  async getSampleRows(
    datasetId: number,
    tableName: string,
    limit = 12,
  ): Promise<SqlExecutionResult> {
    const start = Date.now();
    const pool = this.pools.get(datasetId);
    if (!pool) {
      throw new NotFoundException(`Dataset with ID ${datasetId} not found`);
    }

    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(tableName)) {
      throw new BadRequestException('Invalid table name');
    }

    const safeLimit = Math.min(Math.max(1, Number(limit) || 12), 100);
    try {
      const result = await pool.query(`SELECT * FROM "${tableName}" LIMIT $1`, [safeLimit]);
      return {
        ok: true,
        columns: result.fields.map((f) => f.name),
        rows: result.rows as Record<string, unknown>[],
        rowCount: result.rowCount ?? result.rows.length,
        executionMs: Date.now() - start,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to fetch sample rows';
      return {
        ok: false,
        error: message,
        columns: [],
        rows: [],
        rowCount: 0,
        executionMs: Date.now() - start,
      };
    }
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

  private classifyPgType(dataType: string, udtName: string): 'time' | 'num' | 'str' | 'uuid' {
    const t = `${dataType} ${udtName}`.toLowerCase();
    if (t.includes('uuid')) return 'uuid';
    if (t.includes('date') || t.includes('time')) return 'time';
    if (
      t.includes('int') ||
      t.includes('numeric') ||
      t.includes('decimal') ||
      t.includes('double') ||
      t.includes('real') ||
      t.includes('float')
    ) {
      return 'num';
    }
    return 'str';
  }

  async onModuleDestroy() {
    for (const pool of this.pools.values()) {
      await pool.end();
    }
  }
}
