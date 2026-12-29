import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('organization_settings')
export class OrganizationSettingsEntity {
  @PrimaryColumn('integer')
  id!: number;

  @Column('text', { name: 'time_zone' })
  timeZone!: string;

  @Column('integer', { name: 'retention_days' })
  retentionDays!: number;
}
