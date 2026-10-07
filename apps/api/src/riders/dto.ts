import { Type } from 'class-transformer';
import { IsBoolean, IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateRiderDto {
  @IsString()
  userId: string;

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
