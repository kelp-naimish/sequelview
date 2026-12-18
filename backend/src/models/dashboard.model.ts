import { Column, Model, Table, DataType, ForeignKey, HasMany } from 'sequelize-typescript';
import { User } from './user.model.js';
import { Vizualization } from './vizualization.model.js';

@Table({
  tableName: 'dashboard',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
})
export class Dashboard extends Model<Dashboard> {
  declare updated_at: Date;

  @Column({
    type: DataType.UUID,
    allowNull: false,
    defaultValue: DataType.UUIDV4,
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

  @Column({
    type: DataType.TEXT,
    allowNull: true,
    defaultValue: '',
  })
  declare description: string;

  @Column({
    type: DataType.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  })
  declare isFavorite: boolean;

  @ForeignKey(() => User)
  @Column({
    type: DataType.UUID,
    allowNull: true,
  })
  declare userId: string | null;

  @Column({
    type: DataType.TEXT,
    allowNull: true,
  })
  declare publicId: string | null;

  @HasMany(() => Vizualization, { onDelete: 'CASCADE' })
  declare vizualizations?: Vizualization[];
}
