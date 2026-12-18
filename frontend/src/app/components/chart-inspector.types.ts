import { ChartConfig } from '../models/sequelview.models';

export interface ChartInspectorChange {
  patch: Partial<ChartConfig>;
  rebuildSql: boolean;
  rederiveOnly?: boolean;
}
