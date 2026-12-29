import { IsIn, IsNumber, Max, Min } from 'class-validator';
import { TargetSlot } from '../../../database/entities/target.entity';

export class TargetInputDto {
  @IsIn(['A', 'B'])
  slot!: TargetSlot;

  @IsNumber({ allowInfinity: false, allowNaN: false })
  @Min(-90)
  @Max(90)
  latitude!: number;

  @IsNumber({ allowInfinity: false, allowNaN: false })
  @Min(-180)
  @Max(180)
  longitude!: number;
}
