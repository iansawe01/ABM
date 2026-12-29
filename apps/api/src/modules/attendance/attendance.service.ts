import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, Repository } from 'typeorm';
import { AccountEntity } from '../../database/entities/account.entity';
import {
  AttendanceEntity,
  AttendanceStatus,
} from '../../database/entities/attendance.entity';
import { EmployeeEntity } from '../../database/entities/employee.entity';
import { MarkAttendanceDto } from './dto/mark-attendance.dto';

function assertWeekday(workDate: string): void {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(workDate)) {
    throw new BadRequestException('Work date must use YYYY-MM-DD format.');
  }

  const date = new Date(`${workDate}T00:00:00.000Z`);
  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== workDate ||
    date.getUTCDay() === 0 ||
    date.getUTCDay() === 6
  ) {
    throw new BadRequestException('Attendance can only be recorded for weekdays.');
  }
}

@Injectable()
export class AttendanceService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(AttendanceEntity)
    private readonly attendance: Repository<AttendanceEntity>,
    @InjectRepository(EmployeeEntity)
    private readonly employees: Repository<EmployeeEntity>,
  ) {}

  async findForDate(workDate: string): Promise<AttendanceEntity[]> {
    assertWeekday(workDate);
    const employees = await this.employees.find();
    const existing = await this.attendance.findBy({ workDate });
    const existingEmployeeIds = new Set(existing.map((entry) => entry.employeeId));
    const now = new Date().toISOString();
    const missing = employees
      .filter((employee) => !existingEmployeeIds.has(employee.id))
      .map((employee) => ({
        id: randomUUID(),
        employeeId: employee.id,
        workDate,
        status: 'unmarked' as AttendanceStatus,
        markedByAccountId: null,
        markedAt: null,
        updatedAt: now,
      }));

    if (missing.length > 0) {
      await this.dataSource.transaction(async (manager) => {
        await manager
          .createQueryBuilder()
          .insert()
          .into(AttendanceEntity)
          .values(missing)
          .orIgnore()
          .execute();
      });
    }

    return this.attendance.find({
      where: { workDate },
      order: { employeeId: 'ASC' },
    });
  }

  async findForAccount(actor: AccountEntity): Promise<AttendanceEntity[]> {
    if (!actor.employeeId) {
      throw new ForbiddenException('No employee profile is linked to this account.');
    }
    return this.attendance.find({
      where: { employeeId: actor.employeeId },
      order: { workDate: 'DESC' },
    });
  }

  async mark(
    employeeId: string,
    workDate: string,
    input: MarkAttendanceDto,
    actor: AccountEntity,
  ): Promise<AttendanceEntity> {
    assertWeekday(workDate);
    const employee = await this.employees.findOneBy({ id: employeeId });
    if (!employee) {
      throw new NotFoundException('Employee not found.');
    }

    const now = new Date().toISOString();
    const row: AttendanceEntity = {
      id: randomUUID(),
      employeeId,
      workDate,
      status: input.status,
      markedByAccountId: actor.id,
      markedAt: now,
      updatedAt: now,
    };

    await this.attendance.upsert(row, {
      conflictPaths: ['employeeId', 'workDate'],
    });

    const saved = await this.attendance.findOneBy({ employeeId, workDate });
    if (!saved) {
      throw new NotFoundException('Attendance record could not be saved.');
    }
    return saved;
  }
}
