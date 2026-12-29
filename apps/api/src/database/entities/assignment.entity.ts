import { Column, Entity, PrimaryColumn } from 'typeorm';

export type AssignmentStatus =
  | 'in_progress'
  | 'awaiting_review'
  | 'approved';

@Entity('assignments')
export class AssignmentEntity {
  @PrimaryColumn('text')
  id!: string;

  @Column('text', { name: 'employee_id' })
  employeeId!: string;

  @Column('text', { name: 'created_by_account_id', nullable: true })
  createdByAccountId!: string | null;

  @Column('text')
  title!: string;

  @Column('text', { nullable: true })
  area!: string | null;

  @Column('text')
  instructions!: string;

  @Column('text', { name: 'scheduled_at' })
  scheduledAt!: string;

  @Column('text', { name: 'deadline_at' })
  deadlineAt!: string;

  @Column('text')
  status!: AssignmentStatus;

  @Column('text', { name: 'approved_at', nullable: true })
  approvedAt!: string | null;

  @Column('text', { name: 'created_at' })
  createdAt!: string;

  @Column('text', { name: 'updated_at' })
  updatedAt!: string;
}
