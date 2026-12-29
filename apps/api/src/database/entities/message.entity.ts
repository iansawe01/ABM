import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('messages')
export class MessageEntity {
  @PrimaryColumn('text')
  id!: string;

  @Column('text', { name: 'assignment_id' })
  assignmentId!: string;

  @Column('text', { name: 'sender_account_id' })
  senderAccountId!: string;

  @Column('text', { name: 'recipient_account_id' })
  recipientAccountId!: string;

  @Column('text')
  body!: string;

  @Column('text', { name: 'sent_at' })
  sentAt!: string;

  @Column('text', { name: 'acknowledged_at', nullable: true })
  acknowledgedAt!: string | null;
}
