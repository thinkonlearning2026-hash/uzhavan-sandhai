import { IsEmail, IsOptional, IsString, Matches, Length } from 'class-validator';

// Indian mobile numbers: 10 digits, starting 6-9.
const PHONE_REGEX = /^[6-9]\d{9}$/;

export class RequestOtpDto {
  @Matches(PHONE_REGEX, { message: 'phone must be a valid 10-digit Indian mobile number' })
  phone: string;
}

export class VerifyOtpDto extends RequestOtpDto {
  @Length(6, 6)
  code: string;
}

export class FirebaseLoginDto {
  @IsString()
  @Length(1, 8192)
  idToken: string;
}

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsEmail()
  email?: string;
}

export class RegisterPushTokenDto {
  @IsString()
  pushToken: string;
}
