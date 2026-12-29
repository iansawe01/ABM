import { Column, Entity, PrimaryColumn } from 'typeorm';

export type InvitationState = 'not_invited' | 'pending' | 'accepted';

@Entity('employees')
export class EmployeeEntity {
  @PrimaryColumn('text')
  id!: string;

  @Column('text', { name: 'display_name' })
  displayName!: string;

  @Column('text', { name: 'employee_number' })
  employeeNumber!: string;

  @Column('text')
  district!: string;

  @Column('text')
  phone!: string;

  @Column('text')
  email!: string;

  @Column('text', { name: 'invitation_state' })
  invitationState!: InvitationState;

  @Column('text', { name: 'invited_at', nullable: true })
  invitedAt!: string | null;

  @Column('text', { name: 'created_at' })
  createdAt!: string;

  @Column('text', { name: 'updated_at' })
  updatedAt!: string;
}
