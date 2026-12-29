import { IsIn } from 'class-validator';
import { AssignmentStatus } from '../../../database/entities/assignment.entity';

export class UpdateAssignmentStatusDto {
  @IsIn(['in_progress', 'awaiting_review', 'approved'])
  status!: AssignmentStatus;
}
