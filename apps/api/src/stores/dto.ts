import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class LocationQuery {
  @Type(() => Number)
  @IsNumber()
  lat: number;

  @Type(() => Number)
  @IsNumber()
  lng: number;
}

export class GeoPointDto {
  @IsNumber()
  lat: number;

  @IsNumber()
  lng: number;
}

export class StoreDto {
  @IsString()
  name: string;

  @IsString()
  code: string;

  @IsString()
  address: string;

  @IsOptional()
  @IsString()
  gstin?: string;

  @IsOptional()
  @IsString()
  fssaiNumber?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @Type(() => Number)
  @IsNumber()
  lat: number;

  @Type(() => Number)
  @IsNumber()
  lng: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  serviceRadiusKm?: number;
}

export class UpdateStoreDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  gstin?: string;

  @IsOptional()
  @IsString()
  fssaiNumber?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  lat?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  lng?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  serviceRadiusKm?: number;

  @IsOptional()
  @IsBoolean()
  isOpen?: boolean;

  // Delivery fee rule, in rupees in the admin UI but paise here, same
  // convention as every other money field.
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  freeDeliveryAboveAmount?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  flatDeliveryFee?: number;

  // Most a cashier may take off a counter bill (percent); null = no limit.
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  maxNegotiationPercent?: number | null;

  // The traced delivery-area boundary. Send null to clear it (falls back
  // to the radius circle); when present it must have enough points to
  // actually describe an area.
  @IsOptional()
  @IsArray()
  @ArrayMinSize(3)
  @ValidateNested({ each: true })
  @Type(() => GeoPointDto)
  deliveryZone?: GeoPointDto[] | null;
}
