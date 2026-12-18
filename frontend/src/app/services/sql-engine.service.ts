import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  ChartConfig,
  DatasetDefinition,
  SqlCellValue,
  SqlQueryResult,
} from '../models/sequelview.models';
import { ApiService, BackendDatasetSummary } from './api.service';
import {
  buildChartSql,
  ChartBuilderSqlConfig,
  deriveChartData,
  DerivedChartData,
  toFiniteNumber,
} from './sql-chart.utils';

export type { DerivedChartData } from './sql-chart.utils';

@Injectable({ providedIn: 'root' })
export class SqlEngineService {
  private readonly api = inject(ApiService);

  readonly backendDatasets = signal<DatasetDefinition[]>([]);
  readonly backendConnected = signal<boolean>(false);

  setBackendDatasets(summaries: BackendDatasetSummary[]): void {
    this.backendConnected.set(true);
    this.backendDatasets.set(
      summaries.map((summary) => ({
        id: summary.key,
        numericId: summary.id,
        label: summary.label || `${summary.name} (${summary.engine})`,
        engine: summary.engine || 'PostgreSQL',
        defaultTable: '',
        tables: [],
        schemaLoaded: false,
      })),
    );
  }

  getDataset(datasetId: string): DatasetDefinition | null {
    const active = this.backendDatasets();
    return (
      active.find(
        (d) =>
          d.id === datasetId ||
          (d.numericId !== undefined && String(d.numericId) === datasetId),
      ) ??
      active[0] ??
      null
    );
  }

  async ensureDatasetSchema(datasetId: string): Promise<DatasetDefinition | null> {
    const current = this.getDataset(datasetId);
    if (!current || !this.backendConnected() || !current.numericId || current.schemaLoaded) {
      return current;
    }

    try {
      const schema = await firstValueFrom(this.api.getDatasetSchema(current.numericId));
      const updated: DatasetDefinition = {
        ...current,
        defaultTable: schema.tables[0]?.name ?? '',
        tables: schema.tables,
        schemaLoaded: true,
      };
      this.backendDatasets.update((list) =>
        list.map((d) => (d.id === updated.id ? updated : d)),
      );
      return updated;
    } catch {
      return current;
    }
  }

  async getSampleRowsAsync(
    datasetId: string,
    tableName: string,
    limit = 12,
  ): Promise<SqlQueryResult> {
    const ds = this.getDataset(datasetId);
    if (!this.backendConnected() || !ds?.numericId || !tableName) {
      return this.errorResult('Backend dataset unavailable.');
    }
    try {
      return await firstValueFrom(this.api.getSampleRows(ds.numericId, tableName, limit));
    } catch (err) {
      return this.errorResult(
        err instanceof Error ? err.message : `Unable to load sample rows from "${tableName}".`,
      );
    }
  }

  buildSqlFromBuilder(config: ChartBuilderSqlConfig): string {
    return buildChartSql(config);
  }

  async executeSqlAsync(datasetId: string, sql: string, limit = 1000): Promise<SqlQueryResult> {
    if (!sql.trim()) {
      return this.errorResult('Enter a SELECT query to run against the dataset.');
    }
    const ds = this.getDataset(datasetId);
    if (!this.backendConnected() || !ds?.numericId) {
      return this.errorResult('Backend SQL engine is not connected.');
    }
    try {
      return await firstValueFrom(this.api.runSql(ds.numericId, sql, limit));
    } catch (err) {
      return this.errorResult(err instanceof Error ? err.message : 'Backend SQL query failed');
    }
  }

  async deriveChartSeriesFromConfigAsync(config: ChartConfig): Promise<DerivedChartData> {
    const sqlResult = await this.executeSqlAsync(config.datasetId, config.sqlQuery);
    return deriveChartData(config, sqlResult);
  }

  deriveChartSeriesFromResult(config: ChartConfig, sqlResult: SqlQueryResult): DerivedChartData {
    return deriveChartData(config, sqlResult);
  }

  isNumericValue(val: SqlCellValue): boolean {
    return toFiniteNumber(val) !== null;
  }

  private errorResult(error: string): SqlQueryResult {
    return { ok: false, error, columns: [], rows: [], executionMs: 0, rowCount: 0 };
  }
}
