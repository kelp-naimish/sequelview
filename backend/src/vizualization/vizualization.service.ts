import { Injectable } from '@nestjs/common';
import { CreateVizualizationDto } from './dto/create-vizualization.dto.js';
import { UpdateVizualizationDto } from './dto/update-vizualization.dto.js';

@Injectable()
export class VizualizationService {
  create(createVizualizationDto: CreateVizualizationDto) {
    
  }

  findAll() {
    return `This action returns all vizualization`;
  }

  findOne(id: number) {
    return `This action returns a #${id} vizualization`;
  }

  update(id: number, updateVizualizationDto: UpdateVizualizationDto) {
    return `This action updates a #${id} vizualization`;
  }

  remove(id: number) {
    return `This action removes a #${id} vizualization`;
  }
}
