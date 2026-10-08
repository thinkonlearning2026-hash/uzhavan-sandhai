import { Type } from 'class-transformer';
import { IsBoolean, IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateRiderDto {
  // Identify the person by phone, not an opaque userId — the admin has no
  // way to know a userId, but they always know the rider's phone number.
  @IsString()
  phone: string;

  @IsString()
  storeId: string;

  @IsOptional()
  @IsString()
  vehicle?: string;
}

export class RiderOnlineDto {
  @IsBoolean()
  online: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  lat?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  lng?: number;
}
