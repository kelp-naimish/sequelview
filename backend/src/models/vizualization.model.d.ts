import { Model } from "sequelize-typescript";
export declare class Vizualization extends Model<Vizualization> {
    vizualizationId: string;
    vizualizationName: string;
    chartType: string;
    query: string;
    chartOption: string;
    dashboardId: string;
    created_at: Date;
    updated_at: Date;
}
