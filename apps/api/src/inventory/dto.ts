import { Type } from 'class-transformer';
import { IsEnum, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { StockReason } from '@prisma/client';

// Reasons a staff/admin member can manually trigger via this endpoint.
// Sales and reservation-release movements are written by the order flow
// itself, not through this DTO.
export type AdjustReason = 'PURCHASE' | 'ADJUSTMENT' | 'WASTAGE' | 'RETURN';

// Either set the stock to an exact figure (what the admin screens use —
// "what's actually on the shelf right now") or nudge it by a +/- amount
// (kept for any caller that genuinely thinks in deltas). Exactly one of
// the two must be given; validated in the controller since class-validator
// can't express "exactly one of these fields" declaratively.
export class AdjustDto {
  @IsString()
  productId: string;

  @IsOptional()
  @IsString()
  storeId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  stock?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  delta?: number;

  @IsEnum(['PURCHASE', 'ADJUSTMENT', 'WASTAGE', 'RETURN'])
  reason: AdjustReason;

  @IsOptional()
  @IsString()
  note?: string;
}

// Reorder level: at or below this much stock, the product shows as low.
export class LowStockDto {
  @IsString()
  productId: string;

  @IsOptional()
  @IsString()
  storeId?: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  lowStockAt: number;
}

export { StockReason };
