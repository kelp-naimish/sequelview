import { getModelToken } from '@nestjs/sequelize';
import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import { Vizualization } from '../models/vizualization.model.js';
import { VizualizationController } from './vizualization.controller.js';
import { VizualizationService } from './vizualization.service.js';

describe('VizualizationController', () => {
  let controller: VizualizationController;

  beforeEach(async () => {
    const mockVizModel = {
      findOne: vi.fn(),
      create: vi.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [VizualizationController],
      providers: [
        VizualizationService,
        { provide: getModelToken(Vizualization), useValue: mockVizModel },
      ],
    }).compile();

    controller = module.get<VizualizationController>(VizualizationController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
