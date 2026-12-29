import {
  BadRequestException,
  Controller,
  Get,
  Param,
  Put,
  Body,
  Query,
} from '@nestjs/common';
import { CurrentAccount } from '../../auth/current-account.decorator';
import { Roles } from '../../auth/roles.decorator';
import { AccountEntity } from '../../database/entities/account.entity';
import { AttendanceEntity } from '../../database/entities/attendance.entity';
import { AttendanceService } from './attendance.service';
import { MarkAttendanceDto } from './dto/mark-attendance.dto';

@Controller('attendance')
export class AttendanceController {
  constructor(private readonly attendance: AttendanceService) {}

  @Get('me')
  findForMe(
    @CurrentAccount() actor: AccountEntity,
  ): Promise<AttendanceEntity[]> {
    return this.attendance.findForAccount(actor);
  }

  @Get()
  @Roles('supervisor')
  findForDate(@Query('date') workDate?: string): Promise<AttendanceEntity[]> {
    if (!workDate) {
      throw new BadRequestException(
        'The date query parameter is required in YYYY-MM-DD format.',
      );
    }
    return this.attendance.findForDate(workDate);
  }

  @Put(':employeeId/:workDate')
  @Roles('supervisor')
  mark(
    @Param('employeeId') employeeId: string,
    @Param('workDate') workDate: string,
    @Body() input: MarkAttendanceDto,
    @CurrentAccount() actor: AccountEntity,
  ): Promise<AttendanceEntity> {
    return this.attendance.mark(employeeId, workDate, input, actor);
  }
}
