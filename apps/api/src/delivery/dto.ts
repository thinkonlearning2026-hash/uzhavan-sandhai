import { IsIn, IsOptional, IsString, Length } from 'class-validator';

export class DeliverDto {
  @IsString()
  @Length(4, 4)
  otp: string;

  // Only meaningful (and required, checked in the controller) for a COD
  // order — some customers pay by UPI/GPay at the door instead of actual
  // cash, and the rider needs to record which really happened.
  @IsOptional()
  @IsIn(['CASH', 'UPI'])
  collectedVia?: 'CASH' | 'UPI';
}
