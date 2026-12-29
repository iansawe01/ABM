import { IsIn } from 'class-validator';
import { AttendanceStatus } from '../../../database/entities/attendance.entity';

export class MarkAttendanceDto {
  @IsIn(['unmarked', 'worked', 'missed'])
  status!: AttendanceStatus;
}
