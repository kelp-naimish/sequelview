import { getModelToken } from '@nestjs/sequelize';
import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import { Vizualization } from '../models/vizualization.model.js';
import { DatasetPoolService } from './dataset-pool.service.js';
import { VizualizationController } from './vizualization.controller.js';
import { VizualizationService } from './vizualization.service.js';

describe('VizualizationController', () => {
  let controller: VizualizationController;
  let service: VizualizationService;

  beforeEach(async () => {
    const mockVizModel = {
      findAll: vi.fn().mockResolvedValue([]),
      findOne: vi.fn(),
      count: vi.fn().mockResolvedValue(0),
      create: vi.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [VizualizationController],
      providers: [
        VizualizationService,
        DatasetPoolService,
        { provide: getModelToken(Vizualization), useValue: mockVizModel },
      ],
    }).compile();

    controller = module.get<VizualizationController>(VizualizationController);
    service = module.get<VizualizationService>(VizualizationService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should delegate runQuery to service', async () => {
    const expected = { ok: true, columns: ['c'], rows: [{ c: 1 }], rowCount: 1, executionMs: 5 };
    const spy = vi.spyOn(service, 'runQuery').mockResolvedValue(expected);
    await expect(controller.runQuery({ datasetId: 1, sql: 'SELECT 1 AS c' })).resolves.toEqual(
      expected,
    );
    expect(spy).toHaveBeenCalled();
  });
});
