import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, In, Repository } from 'typeorm';
import { AccountEntity } from '../../database/entities/account.entity';
import {
  AssignmentEntity,
  AssignmentStatus,
} from '../../database/entities/assignment.entity';
import { AssignmentEventEntity } from '../../database/entities/assignment-event.entity';
import { CaptureEntity } from '../../database/entities/capture.entity';
import { EmployeeEntity } from '../../database/entities/employee.entity';
import { TargetEntity } from '../../database/entities/target.entity';
import { CreateAssignmentDto } from './dto/create-assignment.dto';
import { TargetInputDto } from './dto/target-input.dto';

export interface AssignmentWithTargets extends AssignmentEntity {
  targets: Array<TargetEntity & { capture: CaptureEntity | null }>;
}

@Injectable()
export class AssignmentsService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(AssignmentEntity)
    private readonly assignments: Repository<AssignmentEntity>,
    @InjectRepository(EmployeeEntity)
    private readonly employees: Repository<EmployeeEntity>,
    @InjectRepository(TargetEntity)
    private readonly targets: Repository<TargetEntity>,
    @InjectRepository(CaptureEntity)
    private readonly captures: Repository<CaptureEntity>,
  ) {}

  async create(
    input: CreateAssignmentDto,
    actor: AccountEntity,
  ): Promise<AssignmentWithTargets> {
    const employee = await this.employees.findOneBy({ id: input.employeeId });
    if (!employee) {
      throw new NotFoundException('Employee not found.');
    }

    const slots = input.targets.map((target) => target.slot).sort();
    if (slots[0] !== 'A' || slots[1] !== 'B') {
      throw new UnprocessableEntityException(
        'An assignment must have exactly one target in slot A and one in slot B.',
      );
    }

    const scheduledAt = new Date(input.scheduledAt);
    const deadlineAt = new Date(input.deadlineAt);
    if (
      Number.isNaN(scheduledAt.getTime()) ||
      Number.isNaN(deadlineAt.getTime()) ||
      deadlineAt.getTime() < scheduledAt.getTime()
    ) {
      throw new UnprocessableEntityException(
        'The completion deadline must be at or after the scheduled visit time.',
      );
    }

    const title = input.title.trim();
    const instructions = input.instructions.trim();
    if (!title || !instructions) {
      throw new UnprocessableEntityException(
        'Assignment title and instructions cannot be blank.',
      );
    }

    const now = new Date().toISOString();
    const assignmentId = randomUUID();

    await this.dataSource.transaction(async (manager) => {
      await manager.insert(AssignmentEntity, {
        id: assignmentId,
        employeeId: employee.id,
        createdByAccountId: actor.id,
        title,
        area: input.area?.trim() || null,
        instructions,
        scheduledAt: scheduledAt.toISOString(),
        deadlineAt: deadlineAt.toISOString(),
        status: 'in_progress',
        approvedAt: null,
        createdAt: now,
        updatedAt: now,
      });

      await manager.insert(
        TargetEntity,
        input.targets.map((target: TargetInputDto) => ({
          id: randomUUID(),
          assignmentId,
          slot: target.slot,
          latitude: target.latitude,
          longitude: target.longitude,
        })),
      );
    });

    return this.findOne(assignmentId, actor);
  }

  async findAll(actor: AccountEntity): Promise<AssignmentWithTargets[]> {
    let records: AssignmentEntity[];
    if (actor.role === 'supervisor') {
      records = await this.assignments.find({
        order: { scheduledAt: 'ASC' },
      });
    } else {
      const employeeId = actor.employeeId;
      if (!employeeId) {
        throw new ForbiddenException(
          'No employee profile is linked to this account.',
        );
      }
      records = await this.assignments.find({
        where: { employeeId },
        order: { scheduledAt: 'ASC' },
      });
    }

    return Promise.all(
      records.map((assignment) => this.withTargets(assignment)),
    );
  }

  async findOne(
    id: string,
    actor: AccountEntity,
  ): Promise<AssignmentWithTargets> {
    const assignment = await this.assignments.findOneBy({ id });
    if (!assignment) {
      throw new NotFoundException('Assignment not found.');
    }
    this.assertCanAccess(assignment, actor);
    return this.withTargets(assignment);
  }

  async updateStatus(
    id: string,
    status: AssignmentStatus,
    actor: AccountEntity,
  ): Promise<AssignmentWithTargets> {
    const assignment = await this.assignments.findOneBy({ id });
    if (!assignment) {
      throw new NotFoundException('Assignment not found.');
    }

    if (assignment.status === status) {
      return this.withTargets(assignment);
    }

    const now = new Date().toISOString();
    await this.dataSource.transaction(async (manager) => {
      await manager.update(
        AssignmentEntity,
        { id },
        {
          status,
          approvedAt: status === 'approved' ? now : null,
          updatedAt: now,
        },
      );
      await manager.insert(AssignmentEventEntity, {
        id: randomUUID(),
        assignmentId: id,
        targetId: null,
        actorAccountId: actor.id,
        eventType: 'status_changed',
        previousStatus: assignment.status,
        nextStatus: status,
        note: null,
        occurredAt: now,
      });
    });

    return this.findOne(id, actor);
  }

  assertCanAccess(
    assignment: AssignmentEntity,
    actor: AccountEntity,
  ): void {
    if (
      actor.role === 'field_user' &&
      assignment.employeeId !== actor.employeeId
    ) {
      throw new ForbiddenException('This assignment is not assigned to you.');
    }
  }

  private async withTargets(
    assignment: AssignmentEntity,
  ): Promise<AssignmentWithTargets> {
    const targets = await this.targets.find({
      where: { assignmentId: assignment.id },
      order: { slot: 'ASC' },
    });
    const captures =
      targets.length === 0
        ? []
        : await this.captures.find({
            where: { targetId: In(targets.map((target) => target.id)) },
          });

    return {
      ...assignment,
      targets: targets.map((target) => ({
        ...target,
        capture: captures.find((capture) => capture.targetId === target.id) ?? null,
      })),
    };
  }
}
