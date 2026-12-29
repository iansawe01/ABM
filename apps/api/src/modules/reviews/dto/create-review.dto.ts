import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateReviewDto {
  @IsIn(['accepted', 'recapture_requested'])
  outcome!: 'accepted' | 'recapture_requested';

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}
