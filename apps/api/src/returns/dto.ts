import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { PaymentMethod } from '@prisma/client';

export class ReturnItemInput {
  @IsString()
  orderItemId: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0.001)
  qty: number;
}

export class CreateReturnDto {
  @IsString()
  orderId: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ReturnItemInput)
  items: ReturnItemInput[];

  @IsString()
  reason: string;

  @IsEnum(PaymentMethod)
  refundMode: PaymentMethod;

  @IsOptional()
  @IsString()
  storeId?: string;
}
