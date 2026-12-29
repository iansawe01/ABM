import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AssignmentEntity } from '../../database/entities/assignment.entity';
import { AssignmentEventEntity } from '../../database/entities/assignment-event.entity';
import { CaptureEntity } from '../../database/entities/capture.entity';
import { EmployeeEntity } from '../../database/entities/employee.entity';
import { TargetEntity } from '../../database/entities/target.entity';
import { AssignmentsController } from './assignments.controller';
import { AssignmentsService } from './assignments.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      AssignmentEntity,
      AssignmentEventEntity,
      CaptureEntity,
      EmployeeEntity,
      TargetEntity,
    ]),
  ],
  controllers: [AssignmentsController],
  providers: [AssignmentsService],
  exports: [AssignmentsService],
})
export class AssignmentsModule {}
