import { Column, Entity, PrimaryColumn } from 'typeorm';

export type TargetSlot = 'A' | 'B';

@Entity('targets')
export class TargetEntity {
  @PrimaryColumn('text')
  id!: string;

  @Column('text', { name: 'assignment_id' })
  assignmentId!: string;

  @Column('text')
  slot!: TargetSlot;

  @Column('real')
  latitude!: number;

  @Column('real')
  longitude!: number;
}
