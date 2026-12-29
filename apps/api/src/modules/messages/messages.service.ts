import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { Repository } from 'typeorm';
import { AccountEntity } from '../../database/entities/account.entity';
import { MessageEntity } from '../../database/entities/message.entity';
import { AssignmentsService } from '../assignments/assignments.service';
import { CreateMessageDto } from './dto/create-message.dto';

@Injectable()
export class MessagesService {
  constructor(
    private readonly assignments: AssignmentsService,
    @InjectRepository(AccountEntity)
    private readonly accounts: Repository<AccountEntity>,
    @InjectRepository(MessageEntity)
    private readonly messages: Repository<MessageEntity>,
  ) {}

  async findForAssignment(
    assignmentId: string,
    actor: AccountEntity,
  ): Promise<MessageEntity[]> {
    await this.assignments.findOne(assignmentId, actor);
    return this.messages.find({
      where: { assignmentId },
      order: { sentAt: 'ASC' },
    });
  }

  async send(
    assignmentId: string,
    input: CreateMessageDto,
    actor: AccountEntity,
  ): Promise<MessageEntity> {
    const assignment = await this.assignments.findOne(assignmentId, actor);
    const recipient = await this.accounts.findOneBy({
      id: input.recipientAccountId,
      state: 'active',
    });
    if (!recipient) {
      throw new NotFoundException('Active recipient account not found.');
    }

    if (actor.role === 'field_user') {
      if (recipient.role !== 'supervisor') {
        throw new ForbiddenException(
          'Field users can only message a supervisor in the assignment conversation.',
        );
      }
    } else if (
      recipient.role !== 'field_user' ||
      recipient.employeeId !== assignment.employeeId
    ) {
      throw new ForbiddenException(
        'Supervisors can only message the employee assigned to this assignment.',
      );
    }

    const body = input.body.trim();
    if (!body) {
      throw new UnprocessableEntityException('Message body cannot be blank.');
    }

    return this.messages.save(
      this.messages.create({
        id: randomUUID(),
        assignmentId,
        senderAccountId: actor.id,
        recipientAccountId: recipient.id,
        body,
        sentAt: new Date().toISOString(),
        acknowledgedAt: null,
      }),
    );
  }

  async acknowledge(
    messageId: string,
    actor: AccountEntity,
  ): Promise<MessageEntity> {
    const message = await this.messages.findOneBy({ id: messageId });
    if (!message) {
      throw new NotFoundException('Message not found.');
    }
    if (message.recipientAccountId !== actor.id) {
      throw new ForbiddenException('Only the recipient can acknowledge a message.');
    }
    if (!message.acknowledgedAt) {
      await this.messages.update(
        { id: messageId, recipientAccountId: actor.id },
        { acknowledgedAt: new Date().toISOString() },
      );
    }
    const acknowledged = await this.messages.findOneBy({ id: messageId });
    if (!acknowledged) {
      throw new NotFoundException('Message not found.');
    }
    return acknowledged;
  }
}
