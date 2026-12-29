import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { TargetInputDto } from './target-input.dto';

const timezoneSuffix = /(?:Z|[+-]\d{2}:\d{2})$/;

export class CreateAssignmentDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/)
  employeeId!: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/\S/)
  @MaxLength(160)
  title!: string;

  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(160)
  area?: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/\S/)
  @MaxLength(5000)
  instructions!: string;

  @IsDateString()
  @Matches(timezoneSuffix, {
    message: 'scheduledAt must include a timezone or UTC suffix.',
  })
  scheduledAt!: string;

  @IsDateString()
  @Matches(timezoneSuffix, {
    message: 'deadlineAt must include a timezone or UTC suffix.',
  })
  deadlineAt!: string;

  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(2)
  @ValidateNested({ each: true })
  @Type(() => TargetInputDto)
  targets!: TargetInputDto[];
}
