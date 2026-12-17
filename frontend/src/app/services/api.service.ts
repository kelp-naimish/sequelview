import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { DatasetTable, SqlQueryResult } from '../models/sequelview.models';

export interface BackendDatasetSummary {
  id: number;
  key: string;
  name: string;
  label: string;
  engine: string;
}

export interface BackendDatasetSchema {
  dataset: {
    id: number;
    key: string;
    name: string;
    engine: string;
  };
  tables: DatasetTable[];
  metrics: string[];
}

export interface BackendVizualizationDto {
  vizualizationId: string;
  dashboardId: string;
  vizualizationName: string;
  chartType: string;
  query: string;
  chartOption: Record<string, unknown>;
  position: number;
}

export interface BackendDashboardDto {
  dashboardId: string;
  dashboardName: string;
  datasetId: number;
  datasetKey: string;
  description: string;
  isFavorite: boolean;
  publicId: string | null;
  updatedAt: string;
  vizualizations: BackendVizualizationDto[];
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly platformId = inject(PLATFORM_ID);

  private get baseUrl(): string {
    if (isPlatformBrowser(this.platformId)) {
      return '/api';
    }
    const proc = (
      globalThis as { process?: { env?: Record<string, string | undefined> } }
    ).process;
    const envUrl = proc?.env?.['API_BASE_URL'];
    return envUrl || 'http://127.0.0.1:3000';
  }

  listDatasets(): Observable<BackendDatasetSummary[]> {
    return this.http.get<BackendDatasetSummary[]>(`${this.baseUrl}/datasets`);
  }

  getDatasetSchema(datasetIdOrKey: string | number): Observable<BackendDatasetSchema> {
    return this.http.get<BackendDatasetSchema>(
      `${this.baseUrl}/datasets/${encodeURIComponent(String(datasetIdOrKey))}/schema`,
    );
  }

  getSampleRows(
    datasetIdOrKey: string | number,
    tableName: string,
    limit = 12,
  ): Observable<SqlQueryResult> {
    return this.http.get<SqlQueryResult>(
      `${this.baseUrl}/datasets/${encodeURIComponent(String(datasetIdOrKey))}/tables/${encodeURIComponent(tableName)}/samples?limit=${limit}`,
    );
  }

  runSql(datasetId: number, sql: string, limit = 1000): Observable<SqlQueryResult> {
    return this.http.post<SqlQueryResult>(`${this.baseUrl}/sql/query`, {
      datasetId,
      sql,
      limit,
    });
  }

  listDashboards(): Observable<BackendDashboardDto[]> {
    return this.http.get<BackendDashboardDto[]>(`${this.baseUrl}/dashboard`);
  }

  getDashboard(dashboardId: string): Observable<BackendDashboardDto> {
    return this.http.get<BackendDashboardDto>(
      `${this.baseUrl}/dashboard/${encodeURIComponent(dashboardId)}`,
    );
  }

  getPublicDashboard(publicId: string): Observable<BackendDashboardDto> {
    return this.http.get<BackendDashboardDto>(
      `${this.baseUrl}/dashboard/s/${encodeURIComponent(publicId)}`,
    );
  }

  createDashboard(payload: {
    dashboardName: string;
    datasetName?: string;
    datasetId?: number;
    description?: string;
  }): Observable<BackendDashboardDto> {
    return this.http.post<BackendDashboardDto>(`${this.baseUrl}/dashboard/new`, payload);
  }

  updateDashboard(
    dashboardId: string,
    payload: {
      dashboardName?: string;
      description?: string;
      isFavorite?: boolean;
      chartOrder?: string[];
    },
  ): Observable<BackendDashboardDto> {
    return this.http.patch<BackendDashboardDto>(
      `${this.baseUrl}/dashboard/${encodeURIComponent(dashboardId)}`,
      payload,
    );
  }

  deleteDashboard(dashboardId: string): Observable<{ deleted: boolean; dashboardId: string }> {
    return this.http.delete<{ deleted: boolean; dashboardId: string }>(
      `${this.baseUrl}/dashboard/${encodeURIComponent(dashboardId)}`,
    );
  }

  cloneDashboard(dashboardId: string): Observable<BackendDashboardDto> {
    return this.http.post<BackendDashboardDto>(`${this.baseUrl}/dashboard/clone`, {
      dashboardId,
    });
  }

  shareDashboard(
    dashboardId: string,
  ): Observable<{ dashboardId: string; publicId: string }> {
    return this.http.post<{ dashboardId: string; publicId: string }>(
      `${this.baseUrl}/dashboard/share`,
      { dashboardId },
    );
  }

  createVizualization(
    dashboardId: string,
    payload: {
      vizualizationName: string;
      chartType: string;
      query: string;
      chartOption: Record<string, unknown>;
      position?: number;
    },
  ): Observable<BackendVizualizationDto> {
    return this.http.post<BackendVizualizationDto>(
      `${this.baseUrl}/dashboard/${encodeURIComponent(dashboardId)}/vizualization/new`,
      payload,
    );
  }

  updateVizualization(
    dashboardId: string,
    vizualizationId: string,
    payload: {
      vizualizationName?: string;
      chartType?: string;
      query?: string;
      chartOption?: Record<string, unknown>;
      position?: number;
    },
  ): Observable<BackendVizualizationDto> {
    return this.http.patch<BackendVizualizationDto>(
      `${this.baseUrl}/dashboard/${encodeURIComponent(dashboardId)}/vizualization/${encodeURIComponent(vizualizationId)}`,
      payload,
    );
  }

  deleteVizualization(
    dashboardId: string,
    vizualizationId: string,
  ): Observable<{ deleted: boolean; vizualizationId: string }> {
    return this.http.delete<{ deleted: boolean; vizualizationId: string }>(
      `${this.baseUrl}/dashboard/${encodeURIComponent(dashboardId)}/vizualization/${encodeURIComponent(vizualizationId)}`,
    );
  }
}
