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
let Vizualization = class Vizualization extends Model {
    vizualizationId;
    vizualizationName;
    chartType;
    query;
    chartOption;
    dashboardId;
    created_at;
    updated_at;
};
__decorate([
    Column({
        type: DataType.UUID,
        allowNull: false,
        primaryKey: true
    }),
    __metadata("design:type", String)
], Vizualization.prototype, "vizualizationId", void 0);
__decorate([
    Column({
        type: DataType.TEXT,
        allowedNull: false,
    }),
    __metadata("design:type", String)
], Vizualization.prototype, "vizualizationName", void 0);
__decorate([
    Column({
        type: DataType.TEXT,
        allowNull: false
    }),
    __metadata("design:type", String)
], Vizualization.prototype, "chartType", void 0);
__decorate([
    Column({
        type: DataType.TEXT,
        allowNull: false
    }),
    __metadata("design:type", String)
], Vizualization.prototype, "query", void 0);
__decorate([
    Column({
        type: DataType.JSONB,
        allowNull: false
    }),
    __metadata("design:type", String)
], Vizualization.prototype, "chartOption", void 0);
__decorate([
    Column({
        type: DataType.UUID,
        allowNull: false
    }),
    __metadata("design:type", String)
], Vizualization.prototype, "dashboardId", void 0);
__decorate([
    Column({
        type: DataType.DATE,
        allowNull: false,
    }),
    __metadata("design:type", Date)
], Vizualization.prototype, "created_at", void 0);
__decorate([
    Column({
        type: DataType.DATE,
        allowNull: false,
    }),
    __metadata("design:type", Date)
], Vizualization.prototype, "updated_at", void 0);
Vizualization = __decorate([
    Table({ tableName: 'vizualization' })
], Vizualization);
export { Vizualization };
//# sourceMappingURL=vizualization.model.js.map