import { IsEnum, IsISO8601, IsOptional, IsString } from 'class-validator';
import { BroadcastAudience } from '@prisma/client';

export class CreateBroadcastDto {
  @IsString()
  storeId: string;

  @IsString()
  title: string;

  @IsString()
  body: string;

  @IsOptional()
  @IsString()
  imageUrl?: string;

  @IsEnum(BroadcastAudience)
  audience: BroadcastAudience;

  // Required when audience is CATEGORY, ignored otherwise — enforced in
  // the service rather than here, since it's a cross-field rule.
  @IsOptional()
  @IsString()
  categoryId?: string;

  @IsOptional()
  @IsISO8601()
  scheduledAt?: string;
}
