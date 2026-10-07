import { IsString, Length } from 'class-validator';

export class DeliverDto {
  @IsString()
  @Length(4, 4)
  otp: string;
}
