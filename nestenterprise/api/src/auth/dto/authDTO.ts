import {
  IsEmail,
  IsString,
  IsNotEmpty,
  MinLength,
  IsStrongPassword,
} from 'class-validator';

export class AuthRegisterDTO {
  @IsString()
  @IsNotEmpty()
  readonly name: string;

  @IsEmail()
  readonly email: string;

  @IsString()
  @MinLength(6)
  readonly password: string;
}

export class AuthLoginDTO {
  @IsEmail()
  readonly email: string;

  @IsStrongPassword()
  readonly password: string;
}
