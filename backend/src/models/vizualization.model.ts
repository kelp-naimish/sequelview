import { allowedNodeEnvironmentFlags } from "process";
import { Column, Model, Table, DataType, AllowNull, PrimaryKey, ForeignKey } from "sequelize-typescript";
import { Dashboard } from "./dashboard.model.js";

@Table({tableName: 'vizualization'})
export class Vizualization extends Model<Vizualization>{
    @Column({
        type: DataType.UUID,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
    })
    declare vizualizationId: string;

    @Column({
        type: DataType.TEXT,
        allowNull: false,
    })
    declare vizualizationName: string;

    @Column({
        type: DataType.TEXT,
        allowNull: false
    })
    declare chartType: string;

    @Column({
        type: DataType.TEXT,
        allowNull: false
    })
    declare query: string

    @Column({
        type: DataType.JSONB,
        allowNull: false
    })
    declare chartOption: string

    @ForeignKey(()=> Dashboard)
    @Column({
        type: DataType.UUID,
        allowNull: false
    })
    declare dashboardId: string
}