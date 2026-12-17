import { Column, Model, Table, DataType, ForeignKey, BelongsTo } from 'sequelize-typescript';
import { Dashboard } from './dashboard.model.js';

@Table({
  tableName: 'vizualization',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
})
export class Vizualization extends Model<Vizualization> {
  @Column({
    type: DataType.UUID,
    allowNull: false,
    defaultValue: DataType.UUIDV4,
    primaryKey: true,
  })
  declare vizualizationId: string;

  @Column({
    type: DataType.TEXT,
    allowNull: false,
  })
  declare vizualizationName: string;

  @Column({
    type: DataType.TEXT,
    allowNull: false,
  })
  declare chartType: string;

  @Column({
    type: DataType.TEXT,
    allowNull: false,
    defaultValue: '',
  })
  declare query: string;

  @Column({
    type: DataType.JSONB,
    allowNull: false,
    defaultValue: {},
  })
  declare chartOption: Record<string, unknown>;

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    defaultValue: 0,
  })
  declare position: number;

  @ForeignKey(() => Dashboard)
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  declare dashboardId: string;

  @BelongsTo(() => Dashboard, { onDelete: 'CASCADE' })
  declare dashboard?: ReturnType<() => Dashboard>;
}
