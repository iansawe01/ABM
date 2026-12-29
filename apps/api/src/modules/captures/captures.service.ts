import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, In, Repository } from 'typeorm';
import { AccountEntity } from '../../database/entities/account.entity';
import { AssignmentEntity } from '../../database/entities/assignment.entity';
import { AssignmentEventEntity } from '../../database/entities/assignment-event.entity';
import { CaptureEntity } from '../../database/entities/capture.entity';
import { TargetEntity } from '../../database/entities/target.entity';
import { SubmitCaptureDto } from './dto/submit-capture.dto';

@Injectable()
export class CapturesService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(AssignmentEntity)
    private readonly assignments: Repository<AssignmentEntity>,
    @InjectRepository(TargetEntity)
    private readonly targets: Repository<TargetEntity>,
    @InjectRepository(CaptureEntity)
    private readonly captures: Repository<CaptureEntity>,
  ) {}

  async submit(
    assignmentId: string,
    targetId: string,
    input: SubmitCaptureDto,
    actor: AccountEntity,
  ): Promise<CaptureEntity> {
    if (actor.role !== 'field_user' || !actor.employeeId) {
      throw new ForbiddenException('Only an assigned field user can submit captures.');
    }

    const assignment = await this.assignments.findOneBy({
      id: assignmentId,
      employeeId: actor.employeeId,
    });
    if (!assignment) {
      throw new NotFoundException('Assignment not found.');
    }
    if (assignment.status === 'approved') {
      throw new ConflictException(
        'An approved assignment must be reopened by a supervisor before recapture.',
      );
    }

    const target = await this.targets.findOneBy({
      id: targetId,
      assignmentId,
    });
    if (!target) {
      throw new NotFoundException('Target not found for this assignment.');
    }

    const capturedAt = new Date(input.capturedAt);
    if (Number.isNaN(capturedAt.getTime())) {
      throw new UnprocessableEntityException('Capture time is invalid.');
    }

    const capture: CaptureEntity = {
      id: randomUUID(),
      targetId,
      employeeId: actor.employeeId,
      latitude: input.latitude,
      longitude: input.longitude,
      accuracyMeters: input.accuracyMeters,
      capturedAt: capturedAt.toISOString(),
      submittedAt: new Date().toISOString(),
    };

    const assignmentTargets = await this.targets.findBy({ assignmentId });
    await this.dataSource.transaction(async (manager) => {
      await manager.getRepository(CaptureEntity).upsert(capture, {
        conflictPaths: ['targetId'],
      });
      const savedCaptures = await manager.getRepository(CaptureEntity).find({
        where: { targetId: In(assignmentTargets.map(({ id }) => id)) },
      });
      if (
        savedCaptures.length === assignmentTargets.length &&
        assignment.status === 'in_progress'
      ) {
        const reviewedAt = new Date().toISOString();
        await manager.getRepository(AssignmentEntity).update(
          { id: assignmentId },
          { status: 'awaiting_review', updatedAt: reviewedAt },
        );
        await manager.getRepository(AssignmentEventEntity).insert({
          id: randomUUID(),
          assignmentId,
          targetId: null,
          actorAccountId: actor.id,
          eventType: 'status_changed',
          previousStatus: assignment.status,
          nextStatus: 'awaiting_review',
          note: 'Both target captures were submitted.',
          occurredAt: reviewedAt,
        });
      }
    });

    const saved = await this.captures.findOneBy({ targetId });
    if (!saved) {
      throw new NotFoundException('Capture could not be saved.');
    }
    return saved;
  }
}
