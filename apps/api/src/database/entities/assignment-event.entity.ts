import { Column, Entity, PrimaryColumn } from 'typeorm';

export type AssignmentEventType =
  | 'status_changed'
  | 'capture_accepted'
  | 'recapture_requested';

@Entity('assignment_events')
export class AssignmentEventEntity {
  @PrimaryColumn('text')
  id!: string;

  @Column('text', { name: 'assignment_id' })
  assignmentId!: string;

  @Column('text', { name: 'target_id', nullable: true })
  targetId!: string | null;

  @Column('text', { name: 'actor_account_id', nullable: true })
  actorAccountId!: string | null;

  @Column('text', { name: 'event_type' })
  eventType!: AssignmentEventType;

  @Column('text', { name: 'previous_status', nullable: true })
  previousStatus!: string | null;

  @Column('text', { name: 'next_status', nullable: true })
  nextStatus!: string | null;

  @Column('text', { nullable: true })
  note!: string | null;

  @Column('text', { name: 'occurred_at' })
  occurredAt!: string;
}
