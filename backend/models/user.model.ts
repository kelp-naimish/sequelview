import { Column, Model, Table, DataType, AllowNull, PrimaryKey, ForeignKey } from "sequelize-typescript";

@Table({tableName: 'user'})
export class User extends Model<User> {
    @Column({
        type: DataType.UUID,
        allowNull: false,
        primaryKey: true,
    })
    userId: string;

    @Column({
        type: DataType.TEXT,
        allowNull: false,
    })
    name: string;

    @Column({
        type: DataType.TEXT,
        allowNull: false
    })
    email: string;

    @Column({
        type: DataType.TEXT,
        allowNull: false,
    })
    password: string;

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