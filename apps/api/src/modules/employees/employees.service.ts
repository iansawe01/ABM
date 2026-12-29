import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, QueryFailedError, Repository } from 'typeorm';
import { AccountEntity } from '../../database/entities/account.entity';
import { EmployeeEntity } from '../../database/entities/employee.entity';
import { CreateEmployeeDto } from './dto/create-employee.dto';
import { UpdateEmployeeDto } from './dto/update-employee.dto';

export type EmployeeWithAccount = EmployeeEntity & { accountId: string | null };

function isUniqueConstraintViolation(error: unknown): boolean {
  if (!(error instanceof QueryFailedError)) {
    return false;
  }
  const driverError = error.driverError;
  return (
    typeof driverError === 'object' &&
    driverError !== null &&
    'code' in driverError &&
    driverError.code === 'SQLITE_CONSTRAINT_UNIQUE'
  );
}

function normalizeDisplayName(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

function normalizePhone(value: string): string {
  const normalized = value.trim().replace(/[\s().-]/g, '');
  if (!/^\+?\d{7,25}$/.test(normalized)) {
    throw new BadRequestException(
      'Phone number must contain 7 to 25 digits and an optional leading plus sign.',
    );
  }
  return normalized;
}

@Injectable()
export class EmployeesService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(EmployeeEntity)
    private readonly employees: Repository<EmployeeEntity>,
  ) {}

  async findAll(): Promise<EmployeeWithAccount[]> {
    const employees = await this.employees.find({
      order: { displayName: 'ASC' },
    });
    const accounts = await this.dataSource.getRepository(AccountEntity).find({
      select: { id: true, employeeId: true },
    });
    const accountByEmployee = accounts.reduce((accountMap, account) => {
      if (account.employeeId) {
        accountMap.set(account.employeeId, account.id);
      }
      return accountMap;
    }, new Map<string, string>());
    return employees.map((employee) => ({
      ...employee,
      accountId: accountByEmployee.get(employee.id) ?? null,
    }));
  }

  async findForAccount(account: AccountEntity): Promise<EmployeeWithAccount> {
    if (!account.employeeId) {
      throw new NotFoundException('No employee profile is linked to this account.');
    }
    return {
      ...(await this.findOne(account.employeeId)),
      accountId: account.id,
    };
  }

  async findOne(id: string): Promise<EmployeeEntity> {
    const employee = await this.employees.findOneBy({ id });
    if (!employee) {
      throw new NotFoundException('Employee not found.');
    }
    return employee;
  }

  async create(input: CreateEmployeeDto): Promise<EmployeeEntity> {
    const now = new Date().toISOString();
    const employee = this.employees.create({
      id: randomUUID(),
      displayName: normalizeDisplayName(input.displayName),
      employeeNumber: input.employeeNumber.trim(),
      district: input.district?.trim() || 'Unassigned area',
      phone: normalizePhone(input.phone),
      email: input.email.trim().toLowerCase(),
      invitationState: 'not_invited',
      invitedAt: null,
      createdAt: now,
      updatedAt: now,
    });

    try {
      return await this.employees.save(employee);
    } catch (error: unknown) {
      if (isUniqueConstraintViolation(error)) {
        throw new ConflictException(
          'Display name, employee number, phone, and email must be unique.',
        );
      }
      throw error;
    }
  }

  async update(id: string, input: UpdateEmployeeDto): Promise<EmployeeEntity> {
    if (Object.keys(input).length === 0) {
      throw new BadRequestException('At least one employee field must be provided.');
    }

    const employee = await this.findOne(id);
    const updated = this.employees.merge(employee, {
      ...(input.displayName !== undefined && {
        displayName: normalizeDisplayName(input.displayName),
      }),
      ...(input.employeeNumber !== undefined && {
        employeeNumber: input.employeeNumber.trim(),
      }),
      ...(input.district !== undefined && {
        district: input.district.trim(),
      }),
      ...(input.phone !== undefined && {
        phone: normalizePhone(input.phone),
      }),
      ...(input.email !== undefined && {
        email: input.email.trim().toLowerCase(),
      }),
      updatedAt: new Date().toISOString(),
    });

    try {
      return await this.employees.save(updated);
    } catch (error: unknown) {
      if (isUniqueConstraintViolation(error)) {
        throw new ConflictException(
          'Display name, employee number, phone, and email must be unique.',
        );
      }
      throw error;
    }
  }

  async recordInvitationSent(id: string): Promise<EmployeeEntity> {
    const employee = await this.findOne(id);
    if (employee.invitationState === 'accepted') {
      throw new ConflictException(
        'An accepted invitation cannot be marked as newly sent.',
      );
    }
    if (employee.invitationState === 'pending') {
      return employee;
    }

    const now = new Date().toISOString();
    employee.invitationState = 'pending';
    employee.invitedAt = now;
    employee.updatedAt = now;
    return this.employees.save(employee);
  }

  async remove(id: string): Promise<void> {
    await this.findOne(id);
    await this.dataSource.transaction(async (manager) => {
      await manager.delete(EmployeeEntity, id);
    });
  }
}
