import { Column, Model, Table, DataType, ForeignKey } from "sequelize-typescript";
import { User } from "./user.model.js";

@Table({
    tableName: 'dashboard',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
})
export class Dashboard extends Model<Dashboard> {
    @Column({
        type: DataType.UUID,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
    })
    declare dashboardId: string;

    @Column({
        type: DataType.TEXT,
        allowNull: false,
    })
    declare dashboardName: string;
    
    @Column({
        type: DataType.INTEGER,
        allowNull: false,
    })
    declare datasetId: number;

    @ForeignKey(() => User) 
    @Column({
        type: DataType.UUID,
        allowNull: false,
    })
    declare userId: string;

    @Column({
        type: DataType.TEXT,
        allowNull: true,
    })
    declare publicId: string;
}