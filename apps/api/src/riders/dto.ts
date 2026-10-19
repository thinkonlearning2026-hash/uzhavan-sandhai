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

  // The account may already have a name (if they'd logged in and set one
  // themselves); this lets the admin set or correct it at the same time
  // they're promoted to rider, rather than needing a separate step.
  @IsOptional()
  @IsString()
  name?: string;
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

export class RegisterPushTokenDto {
  @IsString()
  pushToken: string;
}
