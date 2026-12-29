import { Body, Controller, Param, Post } from '@nestjs/common';
import { CurrentAccount } from '../../auth/current-account.decorator';
import { Roles } from '../../auth/roles.decorator';
import { AccountEntity } from '../../database/entities/account.entity';
import { CaptureEntity } from '../../database/entities/capture.entity';
import { CapturesService } from './captures.service';
import { SubmitCaptureDto } from './dto/submit-capture.dto';

@Controller('assignments/:assignmentId/targets/:targetId/capture')
export class CapturesController {
  constructor(private readonly captures: CapturesService) {}

  @Post()
  @Roles('field_user')
  submit(
    @Param('assignmentId') assignmentId: string,
    @Param('targetId') targetId: string,
    @Body() input: SubmitCaptureDto,
    @CurrentAccount() actor: AccountEntity,
  ): Promise<CaptureEntity> {
    return this.captures.submit(assignmentId, targetId, input, actor);
  }
}
