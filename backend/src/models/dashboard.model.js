var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Column, Model, Table, DataType } from "sequelize-typescript";
let Dashboard = class Dashboard extends Model {
    dashboardId;
    dashboardName;
    datasetId;
    userId;
    publicId;
    created_at;
    updated_at;
};
__decorate([
    Column({
        type: DataType.UUID,
        allowNull: false,
        primaryKey: true,
    }),
    __metadata("design:type", String)
], Dashboard.prototype, "dashboardId", void 0);
__decorate([
    Column({
        type: DataType.TEXT,
        allowNull: false,
    }),
    __metadata("design:type", String)
], Dashboard.prototype, "dashboardName", void 0);
__decorate([
    Column({
        type: DataType.INTEGER,
        allowNull: false,
    }),
    __metadata("design:type", Number)
], Dashboard.prototype, "datasetId", void 0);
__decorate([
    Column({
        type: DataType.UUID,
        allowNull: false,
        foreignKey: true
    }),
    __metadata("design:type", String)
], Dashboard.prototype, "userId", void 0);
__decorate([
    Column({
        type: DataType.TEXT,
        allowNull: true,
    }),
    __metadata("design:type", String)
], Dashboard.prototype, "publicId", void 0);
__decorate([
    Column({
        type: DataType.DATE,
        allowNull: false,
        defaultValue: DataType.NOW
    }),
    __metadata("design:type", String)
], Dashboard.prototype, "created_at", void 0);
__decorate([
    Column({
        type: DataType.DATE,
        allowNull: false,
    }),
    __metadata("design:type", String)
], Dashboard.prototype, "updated_at", void 0);
Dashboard = __decorate([
    Table({ tableName: 'dashboard' })
], Dashboard);
export { Dashboard };
//# sourceMappingURL=dashboard.model.js.map