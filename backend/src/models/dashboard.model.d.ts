import { Model } from "sequelize-typescript";
export declare class Dashboard extends Model<Dashboard> {
    dashboardId: string;
    dashboardName: string;
    datasetId: number;
    userId: string;
    publicId: string;
    created_at: string;
    updated_at: string;
}
