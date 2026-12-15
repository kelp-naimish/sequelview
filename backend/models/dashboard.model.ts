import { Column, Model, Table, DataType, ForeignKey } from "sequelize-typescript";

@Table({tableName: 'dashboard'})
export class Dashboard extends Model<Dashboard> {
    @Column({
        type: DataType.UUID,
        allowNull: false,
        primaryKey: true,
    })
    dashboardId: string;

    @Column({
        type: DataType.TEXT,
        allowNull: false,
    })
    dashboardName: string;
    
    @Column({
        type: DataType.INTEGER,
        allowNull: false,
    })
    datasetId: number;

    @Column({
        type: DataType.UUID,
        allowNull: false,
        foreignKey: true
    })
    userId: string;

    @Column({
        type: DataType.TEXT,
        allowNull: true,
    })
    publicId: string;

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