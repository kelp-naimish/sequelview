import { Test, TestingModule } from '@nestjs/testing';
import { VizualizationService } from './vizualization.service.js';

describe('VizualizationService', () => {
  let service: VizualizationService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [VizualizationService],
    }).compile();

    service = module.get<VizualizationService>(VizualizationService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
