import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Min } from 'class-validator';

export class StartShiftDto {
  @IsOptional()
  @IsString()
  storeId?: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  openingCash: number; // paise
}

export class CloseShiftDto {
  @Type(() => Number)
  @IsInt()
  @Min(0)
  countedCash: number; // paise

  @IsOptional()
  @IsString()
  notes?: string;
}
