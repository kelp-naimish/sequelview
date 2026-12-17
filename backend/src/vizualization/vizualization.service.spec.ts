import { getModelToken } from '@nestjs/sequelize';
import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import { Vizualization } from '../models/vizualization.model.js';
import { DatasetPoolService } from './dataset-pool.service.js';
import { VizualizationService } from './vizualization.service.js';

describe('VizualizationService', () => {
  let service: VizualizationService;
  let poolService: DatasetPoolService;
  const mockVizModel = {
    findAll: vi.fn(),
    findOne: vi.fn(),
    count: vi.fn(),
    create: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VizualizationService,
        DatasetPoolService,
        { provide: getModelToken(Vizualization), useValue: mockVizModel },
      ],
    }).compile();

    service = module.get<VizualizationService>(VizualizationService);
    poolService = module.get<DatasetPoolService>(DatasetPoolService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should reject non-SELECT SQL queries safely', async () => {
    poolService.onModuleInit();
    const res = await service.runQuery({ datasetId: 1, sql: 'DELETE FROM shows' });
    expect(res.ok).toBe(false);
    expect(res.error).toContain('SELECT');
  });

  it('should create a visualization with default query and position', async () => {
    mockVizModel.count.mockResolvedValue(2);
    mockVizModel.create.mockImplementation(async (payload) => payload);

    const created = await service.createVizualization('dash-1', {
      vizualizationName: 'Title Count',
      chartType: 'column',
      query: 'SELECT type, COUNT(*) FROM shows GROUP BY 1',
      chartOption: { colSpan: 8 },
    });

    expect(created.dashboardId).toBe('dash-1');
    expect(created.position).toBe(2);
  });
});
