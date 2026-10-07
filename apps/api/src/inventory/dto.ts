import { Type } from 'class-transformer';
import { IsEnum, IsNumber, IsOptional, IsString } from 'class-validator';
import { StockReason } from '@prisma/client';

// Reasons a staff/admin member can manually trigger via this endpoint.
// Sales and reservation-release movements are written by the order flow
// itself, not through this DTO.
export type AdjustReason = 'PURCHASE' | 'ADJUSTMENT' | 'WASTAGE' | 'RETURN';

export class AdjustDto {
  @IsString()
  variantId: string;

  @IsOptional()
  @IsString()
  storeId?: string;

  @Type(() => Number)
  @IsNumber()
  delta: number;

  @IsEnum(['PURCHASE', 'ADJUSTMENT', 'WASTAGE', 'RETURN'])
  reason: AdjustReason;

  @IsOptional()
  @IsString()
  note?: string;
}

export { StockReason };
