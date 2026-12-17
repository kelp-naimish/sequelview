import { getModelToken } from '@nestjs/sequelize';
import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import { Dashboard } from '../models/dashboard.model.js';
import { Vizualization } from '../models/vizualization.model.js';
import { DatasetPoolService } from '../vizualization/dataset-pool.service.js';
import { DashboardController } from './dashboard.controller.js';
import { DashboardService } from './dashboard.service.js';

describe('DashboardController', () => {
  let controller: DashboardController;
  let service: DashboardService;

  beforeEach(async () => {
    const mockDashboardModel = {
      findAll: vi.fn().mockResolvedValue([]),
      findOne: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    };
    const mockVizModel = {
      findAll: vi.fn().mockResolvedValue([]),
      create: vi.fn(),
      update: vi.fn(),
      destroy: vi.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [DashboardController],
      providers: [
        DashboardService,
        DatasetPoolService,
        { provide: getModelToken(Dashboard), useValue: mockDashboardModel },
        { provide: getModelToken(Vizualization), useValue: mockVizModel },
      ],
    }).compile();

    controller = module.get<DashboardController>(DashboardController);
    service = module.get<DashboardService>(DashboardService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should list dashboards', async () => {
    const spy = vi.spyOn(service, 'listDashboards').mockResolvedValue([]);
    await expect(controller.listDashboards()).resolves.toEqual([]);
    expect(spy).toHaveBeenCalled();
  });
});
