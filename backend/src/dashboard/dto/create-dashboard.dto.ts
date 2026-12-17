import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, IsString } from 'class-validator';

export class CreateDashboardDto {
  @IsString()
  dashboardName: string;

  @IsOptional()
  @IsString()
  datasetName?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  datasetId?: number;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsBoolean()
  isFavorite?: boolean;
}
