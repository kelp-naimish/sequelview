import { PartialType } from '@nestjs/mapped-types';
import { CreateVizualizationDto } from './create-vizualization.dto.js';

export class UpdateVizualizationDto extends PartialType(CreateVizualizationDto) {}
