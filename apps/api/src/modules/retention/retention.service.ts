import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { AssignmentEntity } from '../../database/entities/assignment.entity';
import { AttendanceEntity } from '../../database/entities/attendance.entity';
import { OrganizationSettingsEntity } from '../../database/entities/organization-settings.entity';

export interface RetentionResult {
  assignmentsDeleted: number;
  attendanceRowsDeleted: number;
}

@Injectable()
export class RetentionService {
  private readonly logger = new Logger(RetentionService.name);

  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(OrganizationSettingsEntity)
    private readonly settings: Repository<OrganizationSettingsEntity>,
  ) {}

  @Cron('0 2 * * *', { timeZone: 'UTC' })
  async runScheduledCleanup(): Promise<void> {
    const result = await this.cleanupExpiredData(new Date());
    this.logger.log(
      `Retention cleanup removed ${result.assignmentsDeleted} assignments and ${result.attendanceRowsDeleted} attendance rows.`,
    );
  }

  async cleanupExpiredData(now: Date): Promise<RetentionResult> {
    const settings = await this.settings.findOneBy({ id: 1 });
    if (!settings) {
      throw new Error('Organization retention settings are missing.');
    }

    const cutoffMillis =
      now.getTime() - settings.retentionDays * 24 * 60 * 60 * 1000;
    const cutoffTimestamp = new Date(cutoffMillis).toISOString();
    const cutoffDate = cutoffTimestamp.slice(0, 10);

    return this.dataSource.transaction(async (manager) => {
      const assignmentResult = await manager
        .createQueryBuilder()
        .delete()
        .from(AssignmentEntity)
        .where('"status" = :status', { status: 'approved' })
        .andWhere('"approved_at" IS NOT NULL')
        .andWhere('"approved_at" <= :cutoff', { cutoff: cutoffTimestamp })
        .execute();

      const attendanceResult = await manager
        .createQueryBuilder()
        .delete()
        .from(AttendanceEntity)
        .where('"work_date" <= :cutoffDate', { cutoffDate })
        .execute();

      return {
        assignmentsDeleted: assignmentResult.affected ?? 0,
        attendanceRowsDeleted: attendanceResult.affected ?? 0,
      };
    });
  }
}
