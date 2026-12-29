import {
  IsDateString,
  IsNumber,
  Matches,
  Max,
  Min,
} from 'class-validator';

const timezoneSuffix = /(?:Z|[+-]\d{2}:\d{2})$/;

export class SubmitCaptureDto {
  @IsNumber({ allowInfinity: false, allowNaN: false })
  @Min(-90)
  @Max(90)
  latitude!: number;

  @IsNumber({ allowInfinity: false, allowNaN: false })
  @Min(-180)
  @Max(180)
  longitude!: number;

  @IsNumber({ allowInfinity: false, allowNaN: false })
  @Min(0)
  accuracyMeters!: number;

  @IsDateString()
  @Matches(timezoneSuffix, {
    message: 'capturedAt must include a timezone or UTC suffix.',
  })
  capturedAt!: string;
}
