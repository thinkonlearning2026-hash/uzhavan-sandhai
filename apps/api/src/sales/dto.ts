import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Min,
  ValidateNested,
} from 'class-validator';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MESSAGE = { message: 'Dates must look like 2026-12-21' };

export class RangeQuery {
  @IsOptional()
  @IsString()
  storeId?: string;

  @Matches(DAY, DAY_MESSAGE)
  from: string;

  @Matches(DAY, DAY_MESSAGE)
  to: string;
}

export class PurchaseLineDto {
  @IsString()
  productId: string;

  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  qty: number;

  // Total paid for this line, in paise.
  @IsInt()
  @Min(0)
  total: number;

  // New selling price per base unit (e.g. per kg), in paise. When given,
  // every pack size of the product is re-priced from it.
  @IsOptional()
  @IsInt()
  @Min(1)
  sellPrice?: number;
}

export class CreatePurchasesDto {
  @IsOptional()
  @IsString()
  storeId?: string;

  @Matches(DAY, DAY_MESSAGE)
  date: string;

  @IsOptional()
  @IsString()
  supplier?: string;

  @IsOptional()
  @IsString()
  billRef?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => PurchaseLineDto)
  lines: PurchaseLineDto[];
}

export class CreateWastageDto {
  @IsOptional()
  @IsString()
  storeId?: string;

  @Matches(DAY, DAY_MESSAGE)
  date: string;

  @IsString()
  productId: string;

  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  qty: number;

  @Matches(/\S/, { message: 'Enter a reason' })
  reason: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class CreateExpenseDto {
  @IsOptional()
  @IsString()
  storeId?: string;

  @Matches(DAY, DAY_MESSAGE)
  date: string;

  @Matches(/\S/, { message: 'Enter an expense category' })
  category: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsInt()
  @Min(1)
  amount: number;

  @IsOptional()
  @IsString()
  paidTo?: string;

  @IsIn(['CASH', 'UPI', 'CARD', 'BANK'])
  paymentMode: string;
}
