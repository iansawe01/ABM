import { Column, Entity, PrimaryColumn } from 'typeorm';

export type AccountRole = 'supervisor' | 'field_user';
export type AccountState = 'active' | 'disabled';

@Entity('accounts')
export class AccountEntity {
  @PrimaryColumn('text')
  id!: string;

  @Column('text', { unique: true })
  subject!: string;

  @Column('text')
  role!: AccountRole;

  @Column('text', { name: 'employee_id', nullable: true, unique: true })
  employeeId!: string | null;

  @Column('text')
  state!: AccountState;

  @Column('text', { name: 'created_at' })
  createdAt!: string;
}
