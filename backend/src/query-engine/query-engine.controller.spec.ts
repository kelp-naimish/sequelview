import { Test, TestingModule } from '@nestjs/testing';
import { QueryEngineController } from './query-engine.controller.js';
import { QueryEngineService } from './query-engine.service.js';

describe('QueryEngineController', () => {
  let controller: QueryEngineController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [QueryEngineController],
      providers: [QueryEngineService],
    }).compile();

    controller = module.get<QueryEngineController>(QueryEngineController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
