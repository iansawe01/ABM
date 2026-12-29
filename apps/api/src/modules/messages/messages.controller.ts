import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { CurrentAccount } from '../../auth/current-account.decorator';
import { AccountEntity } from '../../database/entities/account.entity';
import { MessageEntity } from '../../database/entities/message.entity';
import { CreateMessageDto } from './dto/create-message.dto';
import { MessagesService } from './messages.service';

@Controller()
export class MessagesController {
  constructor(private readonly messages: MessagesService) {}

  @Get('assignments/:assignmentId/messages')
  findForAssignment(
    @Param('assignmentId') assignmentId: string,
    @CurrentAccount() actor: AccountEntity,
  ): Promise<MessageEntity[]> {
    return this.messages.findForAssignment(assignmentId, actor);
  }

  @Post('assignments/:assignmentId/messages')
  send(
    @Param('assignmentId') assignmentId: string,
    @Body() input: CreateMessageDto,
    @CurrentAccount() actor: AccountEntity,
  ): Promise<MessageEntity> {
    return this.messages.send(assignmentId, input, actor);
  }

  @Patch('messages/:messageId/acknowledge')
  acknowledge(
    @Param('messageId') messageId: string,
    @CurrentAccount() actor: AccountEntity,
  ): Promise<MessageEntity> {
    return this.messages.acknowledge(messageId, actor);
  }
}
