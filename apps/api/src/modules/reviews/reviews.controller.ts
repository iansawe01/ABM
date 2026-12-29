import {
  Body,
  Controller,
  Get,
  Param,
  Post,
} from '@nestjs/common';
import { CurrentAccount } from '../../auth/current-account.decorator';
import { Roles } from '../../auth/roles.decorator';
import { AccountEntity } from '../../database/entities/account.entity';
import { AssignmentEventEntity } from '../../database/entities/assignment-event.entity';
import { CreateReviewDto } from './dto/create-review.dto';
import { ReviewsService } from './reviews.service';

@Controller('assignments/:assignmentId')
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get('events')
  findEvents(
    @Param('assignmentId') assignmentId: string,
    @CurrentAccount() actor: AccountEntity,
  ): Promise<AssignmentEventEntity[]> {
    return this.reviews.findForAssignment(assignmentId, actor);
  }

  @Post('targets/:targetId/reviews')
  @Roles('supervisor')
  create(
    @Param('assignmentId') assignmentId: string,
    @Param('targetId') targetId: string,
    @Body() input: CreateReviewDto,
    @CurrentAccount() actor: AccountEntity,
  ): Promise<AssignmentEventEntity> {
    return this.reviews.create(assignmentId, targetId, input, actor);
  }
}
