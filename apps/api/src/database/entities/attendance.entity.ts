import { Column, Entity, PrimaryColumn } from 'typeorm';

export type AttendanceStatus = 'unmarked' | 'worked' | 'missed';

@Entity('attendance')
export class AttendanceEntity {
  @PrimaryColumn('text')
  id!: string;

  @Column('text', { name: 'employee_id' })
  employeeId!: string;

  @Column('text', { name: 'work_date' })
  workDate!: string;

  @Column('text')
  status!: AttendanceStatus;

  @Column('text', { name: 'marked_by_account_id', nullable: true })
  markedByAccountId!: string | null;

  @Column('text', { name: 'marked_at', nullable: true })
  markedAt!: string | null;

  @Column('text', { name: 'updated_at' })
  updatedAt!: string;
}
