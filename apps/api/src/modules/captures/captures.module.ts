import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AssignmentEntity } from '../../database/entities/assignment.entity';
import { CaptureEntity } from '../../database/entities/capture.entity';
import { TargetEntity } from '../../database/entities/target.entity';
import { CapturesController } from './captures.controller';
import { CapturesService } from './captures.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      AssignmentEntity,
      CaptureEntity,
      TargetEntity,
    ]),
  ],
  controllers: [CapturesController],
  providers: [CapturesService],
})
export class CapturesModule {}
