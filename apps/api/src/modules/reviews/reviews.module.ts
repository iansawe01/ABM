import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AssignmentEventEntity } from '../../database/entities/assignment-event.entity';
import { CaptureEntity } from '../../database/entities/capture.entity';
import { TargetEntity } from '../../database/entities/target.entity';
import { AssignmentsModule } from '../assignments/assignments.module';
import { ReviewsController } from './reviews.controller';
import { ReviewsService } from './reviews.service';

@Module({
  imports: [
    AssignmentsModule,
    TypeOrmModule.forFeature([
      AssignmentEventEntity,
      CaptureEntity,
      TargetEntity,
    ]),
  ],
  controllers: [ReviewsController],
  providers: [ReviewsService],
})
export class ReviewsModule {}
