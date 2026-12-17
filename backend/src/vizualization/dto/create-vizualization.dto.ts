import { Type } from 'class-transformer';
import { IsInt, IsObject, IsOptional, IsString } from 'class-validator';

export class CreateVizualizationDto {
  @IsOptional()
  @IsString()
  dashboardId?: string;

  @IsString()
  vizualizationName: string;

  @IsString()
  chartType: string;

  @IsOptional()
  @IsString()
  query?: string;

  @IsOptional()
  @IsObject()
  chartOption?: Record<string, unknown>;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  position?: number;
}
