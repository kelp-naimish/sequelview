import { allowedNodeEnvironmentFlags } from "process";
import { Column, Model, Table, DataType, AllowNull, PrimaryKey, ForeignKey } from "sequelize-typescript";

@Table({tableName: 'vizualization'})
export class Vizualization extends Model<Vizualization>{
    @Column({
        type: DataType.UUID,
        allowNull: false,
        primaryKey: true
    })
    vizualizationId: string

    @Column({
        type: DataType.TEXT,
        allowedNull: false,
    })
    vizualizationName: string

    @Column({
        type: DataType.TEXT,
        allowNull: false
    })
    chartType: string

    @Column({
        type: DataType.TEXT,
        allowNull: false
    })
    query: string

    @Column({
        type: DataType.JSONB,
        allowNull: false
    })
    chartOption: string

    @Column({
        type: DataType.UUID,
        allowNull: false
    })
    dashboardId: string

    @Column({
        type: DataType.DATE,
        allowNull: false,
    })
    created_at: Date;

    @Column({
        type: DataType.DATE,
        allowNull: false,
    })
    updated_at: Date;
}