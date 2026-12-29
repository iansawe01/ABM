import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('captures')
export class CaptureEntity {
  @PrimaryColumn('text')
  id!: string;

  @Column('text', { name: 'target_id', unique: true })
  targetId!: string;

  @Column('text', { name: 'employee_id' })
  employeeId!: string;

  @Column('real')
  latitude!: number;

  @Column('real')
  longitude!: number;

  @Column('real', { name: 'accuracy_meters' })
  accuracyMeters!: number;

  @Column('text', { name: 'captured_at' })
  capturedAt!: string;

  @Column('text', { name: 'submitted_at' })
  submittedAt!: string;
}
