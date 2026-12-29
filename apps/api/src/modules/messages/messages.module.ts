import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccountEntity } from '../../database/entities/account.entity';
import { MessageEntity } from '../../database/entities/message.entity';
import { AssignmentsModule } from '../assignments/assignments.module';
import { MessagesController } from './messages.controller';
import { MessagesService } from './messages.service';

@Module({
  imports: [
    AssignmentsModule,
    TypeOrmModule.forFeature([AccountEntity, MessageEntity]),
  ],
  controllers: [MessagesController],
  providers: [MessagesService],
})
export class MessagesModule {}
