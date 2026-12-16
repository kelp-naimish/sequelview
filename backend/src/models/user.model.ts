import { Column, Model, Table, DataType, AllowNull, PrimaryKey, ForeignKey } from "sequelize-typescript";

@Table({tableName: 'user'})
export class User extends Model<User> {
    @Column({
        type: DataType.UUID,
        allowNull: false,
        autoIncrement:true,
        primaryKey: true,
    })
    declare userId: string;

    @Column({
        type: DataType.TEXT,
        allowNull: false,
    })
    declare name: string;

    @Column({
        type: DataType.TEXT,
        allowNull: false
    })
    declare email: string;

    @Column({
        type: DataType.TEXT,
        allowNull: false,
    })
    declare password: string;
}