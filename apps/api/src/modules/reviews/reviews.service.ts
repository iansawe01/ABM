import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { Repository } from 'typeorm';
import { AssignmentsService } from '../assignments/assignments.service';
import { AccountEntity } from '../../database/entities/account.entity';
import { AssignmentEventEntity } from '../../database/entities/assignment-event.entity';
import { CaptureEntity } from '../../database/entities/capture.entity';
import { TargetEntity } from '../../database/entities/target.entity';
import { CreateReviewDto } from './dto/create-review.dto';

@Injectable()
export class ReviewsService {
  constructor(
    private readonly assignments: AssignmentsService,
    @InjectRepository(AssignmentEventEntity)
    private readonly events: Repository<AssignmentEventEntity>,
    @InjectRepository(CaptureEntity)
    private readonly captures: Repository<CaptureEntity>,
    @InjectRepository(TargetEntity)
    private readonly targets: Repository<TargetEntity>,
  ) {}

  async findForAssignment(
    assignmentId: string,
    actor: AccountEntity,
  ): Promise<AssignmentEventEntity[]> {
    await this.assignments.findOne(assignmentId, actor);
    return this.events.find({
      where: { assignmentId },
      order: { occurredAt: 'ASC' },
    });
  }

  async create(
    assignmentId: string,
    targetId: string,
    input: CreateReviewDto,
    actor: AccountEntity,
  ): Promise<AssignmentEventEntity> {
    const assignment = await this.assignments.findOne(assignmentId, actor);
    if (assignment.status === 'approved') {
      throw new BadRequestException(
        'Reopen the assignment before recording another capture review.',
      );
    }

    const target = await this.targets.findOneBy({
      id: targetId,
      assignmentId,
    });
    if (!target) {
      throw new NotFoundException('Target not found for this assignment.');
    }

    if (input.outcome === 'accepted') {
      const capture = await this.captures.findOneBy({ targetId });
      if (!capture) {
        throw new BadRequestException(
          'A target must have a submitted capture before it can be accepted.',
        );
      }
    }

    const event = this.events.create({
      id: randomUUID(),
      assignmentId,
      targetId,
      actorAccountId: actor.id,
      eventType:
        input.outcome === 'accepted'
          ? 'capture_accepted'
          : 'recapture_requested',
      previousStatus: null,
      nextStatus: null,
      note: input.note?.trim() || null,
      occurredAt: new Date().toISOString(),
    });
    return this.events.save(event);
  }
}
