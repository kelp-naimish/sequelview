import { NotFoundException } from '@nestjs/common';
import { getModelToken } from '@nestjs/sequelize';
import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import { Dashboard } from '../models/dashboard.model.js';
import { Vizualization } from '../models/vizualization.model.js';
import { DatasetPoolService } from '../vizualization/dataset-pool.service.js';
import { DashboardService } from './dashboard.service.js';

describe('DashboardService', () => {
  let service: DashboardService;
  const mockDashboardModel = {
    findAll: vi.fn(),
    findOne: vi.fn(),
    create: vi.fn(),
  };
  const mockVizModel = {
    findAll: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    destroy: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DashboardService,
        DatasetPoolService,
        { provide: getModelToken(Dashboard), useValue: mockDashboardModel },
        { provide: getModelToken(Vizualization), useValue: mockVizModel },
      ],
    }).compile();

    service = module.get<DashboardService>(DashboardService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should throw NotFoundException when dashboard does not exist', async () => {
    mockDashboardModel.findOne.mockResolvedValue(null);
    await expect(service.viewDashboard('missing-id')).rejects.toThrow(NotFoundException);
  });

  it('should create and return a serialized dashboard', async () => {
    const id = '11111111-1111-4111-8111-111111111111';
    const record = {
      dashboardId: id,
      dashboardName: 'Netflix Insights',
      datasetId: 1,
      description: 'desc',
      isFavorite: false,
      publicId: null,
      vizualizations: [],
      getDataValue: () => '2026-12-16T00:00:00.000Z',
    };
    mockDashboardModel.create.mockResolvedValue(record);
    mockDashboardModel.findOne.mockResolvedValue(record);

    const created = await service.createDashboard({
      dashboardName: 'Netflix Insights',
      datasetName: 'netflix',
    });

    expect(created.dashboardId).toBe(id);
    expect(created.datasetKey).toBe('netflix');
  });

  it('should generate and return publicId on shareDashboard', async () => {
    const id = '11111111-1111-4111-8111-111111111111';
    const update = vi.fn().mockResolvedValue(undefined);
    mockDashboardModel.findOne.mockResolvedValue({
      dashboardId: id,
      publicId: null,
      update,
    });

    const shared = await service.shareDashboard(id);
    expect(shared.dashboardId).toBe(id);
    expect(shared.publicId).toHaveLength(22);
    expect(update).toHaveBeenCalled();
  });

  it('should clone a dashboard and preserve its owner without copying its public link', async () => {
    const sourceId = '11111111-1111-4111-8111-111111111111';
    const cloneId = '33333333-3333-4333-8333-333333333333';
    const source = {
      dashboardId: sourceId,
      dashboardName: 'Analytics',
      datasetId: 1,
      description: 'Source dashboard',
      isFavorite: true,
      userId: '22222222-2222-4222-8222-222222222222',
      publicId: 'source-public-id',
    };
    const clone = {
      dashboardId: cloneId,
      dashboardName: 'Analytics (Copy)',
      datasetId: 1,
      description: 'Source dashboard',
      isFavorite: false,
      userId: source.userId,
      publicId: null,
      vizualizations: [],
    };

    mockDashboardModel.findOne
      .mockResolvedValueOnce(source)
      .mockResolvedValueOnce(clone);
    mockDashboardModel.create.mockResolvedValue(clone);
    mockVizModel.findAll.mockResolvedValue([]);

    const result = await service.cloneDashboard({ dashboardId: sourceId });

    expect(mockDashboardModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        dashboardName: 'Analytics (Copy)',
        userId: source.userId,
        publicId: null,
      }),
    );
    expect(result.dashboardId).toBe(cloneId);
  });
});
