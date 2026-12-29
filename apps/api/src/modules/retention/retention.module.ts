import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AssignmentEntity } from '../../database/entities/assignment.entity';
import { AttendanceEntity } from '../../database/entities/attendance.entity';
import { OrganizationSettingsEntity } from '../../database/entities/organization-settings.entity';
import { RetentionService } from './retention.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      AssignmentEntity,
      AttendanceEntity,
      OrganizationSettingsEntity,
    ]),
  ],
  providers: [RetentionService],
})
export class RetentionModule {}
