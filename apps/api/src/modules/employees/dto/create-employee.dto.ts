import {
  IsEmail,
  IsNotEmpty,
  IsString,
  IsOptional,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateEmployeeDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/)
  @MaxLength(120)
  displayName!: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/\S/)
  @MaxLength(80)
  employeeNumber!: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/\S/)
  @Matches(/^[+0-9().\-\s]+$/)
  @MinLength(7)
  @MaxLength(25)
  phone!: string;

  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(120)
  district?: string;
}
