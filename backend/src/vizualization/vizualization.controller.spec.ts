import { Test, TestingModule } from '@nestjs/testing';
import { VizualizationController } from './vizualization.controller.js';
import { VizualizationService } from './vizualization.service.js';

describe('VizualizationController', () => {
  let controller: VizualizationController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [VizualizationController],
      providers: [VizualizationService],
    }).compile();

    controller = module.get<VizualizationController>(VizualizationController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
