import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Min,
  ValidateNested,
} from 'class-validator';
import { PaymentMethod } from '@prisma/client';

export class OrderItemInput {
  @IsString()
  variantId: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0.001)
  qty: number;
}

export class CreateOnlineOrderDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => OrderItemInput)
  items: OrderItemInput[];

  @IsString()
  addressId: string;

  @IsEnum(PaymentMethod)
  paymentMethod: PaymentMethod;

  @IsOptional()
  @IsString()
  couponCode?: string;
}

export class QuoteDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => OrderItemInput)
  items: OrderItemInput[];

  @IsString()
  storeId: string;

  @IsOptional()
  @IsString()
  couponCode?: string;
}

export class CreatePosOrderDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => OrderItemInput)
  items: OrderItemInput[];

  // Admins may bill for any store; staff/billing accounts are locked to
  // their own and don't need to pass this.
  @IsOptional()
  @IsString()
  storeId?: string;

  @IsEnum(PaymentMethod)
  paymentMethod: PaymentMethod;

  @IsOptional()
  @IsString()
  couponCode?: string;

  // The amount agreed with a customer who bargained, in paise. Leave out
  // to bill the full amount.
  @IsOptional()
  @IsInt()
  @Min(1)
  finalAmount?: number;

  // Every counter sale is tied to a customer now, so repeat buyers build up
  // real order history instead of every bill being an anonymous walk-in.
  @Matches(/^[6-9]\d{9}$/, { message: 'Enter a valid 10-digit Indian mobile number' })
  customerPhone: string;

  @IsString()
  @Matches(/\S/, { message: 'Enter the customer’s name' })
  customerName: string;

  @IsString()
  @Matches(/\S/, { message: 'Enter the customer’s address' })
  customerAddress: string;
}

export class UpdateOrderStatusDto {
  @IsIn(['CONFIRMED', 'PACKED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'])
  status: 'CONFIRMED' | 'PACKED' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'CANCELLED';
}

export class AssignRiderDto {
  @IsString()
  riderId: string;
}
