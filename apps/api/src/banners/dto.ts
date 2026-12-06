import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Matches } from 'class-validator';
import { Type } from 'class-transformer';

export const BANNER_PLACEMENTS = ['HERO', 'TILE'] as const;
export const BANNER_LINK_TYPES = ['CATEGORY', 'PRODUCT', 'SEARCH'] as const;

const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;

export class CreateBannerDto {
  @IsString()
  storeId: string;

  // A slide is either a photo (imageUrl) or a text design (title +
  // bgColor) — "must have one or the other" is enforced in the service,
  // since that's a cross-field rule class-validator can't express cleanly.
  @IsOptional()
  @IsString()
  imageUrl?: string;

  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  subtitle?: string;

  @IsOptional()
  @Matches(HEX_COLOR, { message: 'bgColor must be a hex color like #16A34A' })
  bgColor?: string;

  @IsOptional()
  @IsIn(BANNER_PLACEMENTS)
  placement?: (typeof BANNER_PLACEMENTS)[number];

  @IsOptional()
  @IsString()
  tag?: string;

  @IsOptional()
  @IsIn(BANNER_LINK_TYPES)
  linkType?: (typeof BANNER_LINK_TYPES)[number];

  @IsOptional()
  @IsString()
  linkValue?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sortOrder?: number;
}

export class UpdateBannerDto {
  // Each accepts null too (not just omission), so a banner can switch
  // from a photo to a text design or back — e.g. sending imageUrl: null
  // alongside a title clears the photo and keeps the text slide.
  @IsOptional()
  @IsString()
  imageUrl?: string | null;

  @IsOptional()
  @IsString()
  title?: string | null;

  @IsOptional()
  @IsString()
  subtitle?: string | null;

  @IsOptional()
  @Matches(HEX_COLOR, { message: 'bgColor must be a hex color like #16A34A' })
  bgColor?: string | null;

  @IsOptional()
  @IsString()
  tag?: string | null;

  @IsOptional()
  @IsIn(BANNER_LINK_TYPES)
  linkType?: (typeof BANNER_LINK_TYPES)[number] | null;

  @IsOptional()
  @IsString()
  linkValue?: string | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
