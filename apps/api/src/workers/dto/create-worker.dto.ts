import {
  IsBoolean,
  IsEmail,
  IsHexColor,
  IsOptional,
  IsString,
  MinLength,
} from "class-validator";

export class CreateWorkerDto {
  @IsString()
  @MinLength(1)
  name: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsHexColor()
  color?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
