import { IsString } from 'class-validator';

export class CloneDashboardDto {
  @IsString()
  dashboardId: string;
}
