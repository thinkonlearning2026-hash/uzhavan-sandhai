import { IsBoolean, IsIn, IsOptional, IsString } from 'class-validator';

export class CreateStaffDto {
  // Identify by phone, not an opaque userId — same reasoning as riders:
  // the admin knows a phone number, never a database id.
  @IsString()
  phone: string;

  @IsIn(['STAFF', 'BILLING'])
  role: 'STAFF' | 'BILLING';

  @IsString()
  storeId: string;

  @IsOptional()
  @IsString()
  name?: string;
}

export class UpdateStaffDto {
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
