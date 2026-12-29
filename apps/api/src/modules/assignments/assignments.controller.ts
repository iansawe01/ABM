import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { CurrentAccount } from '../../auth/current-account.decorator';
import { Roles } from '../../auth/roles.decorator';
import { AccountEntity } from '../../database/entities/account.entity';
import { AssignmentWithTargets, AssignmentsService } from './assignments.service';
import { CreateAssignmentDto } from './dto/create-assignment.dto';
import { UpdateAssignmentStatusDto } from './dto/update-assignment-status.dto';

@Controller('assignments')
export class AssignmentsController {
  constructor(private readonly assignments: AssignmentsService) {}

  @Get()
  findAll(
    @CurrentAccount() actor: AccountEntity,
  ): Promise<AssignmentWithTargets[]> {
    return this.assignments.findAll(actor);
  }

  @Get(':id')
  findOne(
    @Param('id') id: string,
    @CurrentAccount() actor: AccountEntity,
  ): Promise<AssignmentWithTargets> {
    return this.assignments.findOne(id, actor);
  }

  @Post()
  @Roles('supervisor')
  create(
    @Body() input: CreateAssignmentDto,
    @CurrentAccount() actor: AccountEntity,
  ): Promise<AssignmentWithTargets> {
    return this.assignments.create(input, actor);
  }

  @Patch(':id/status')
  @Roles('supervisor')
  updateStatus(
    @Param('id') id: string,
    @Body() input: UpdateAssignmentStatusDto,
    @CurrentAccount() actor: AccountEntity,
  ): Promise<AssignmentWithTargets> {
    return this.assignments.updateStatus(id, input.status, actor);
  }
}
