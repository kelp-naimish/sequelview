import { IsArray, IsBoolean, IsInt, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';

export class UpdateDashboardDto {
  @IsOptional()
  @IsString()
  dashboardName?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsBoolean()
  isFavorite?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  datasetId?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  chartOrder?: string[];
}
