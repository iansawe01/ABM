import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { AccountEntity } from '../../database/entities/account.entity';
import { EmployeeEntity } from '../../database/entities/employee.entity';
import { CurrentAccount } from '../../auth/current-account.decorator';
import { Roles } from '../../auth/roles.decorator';
import { CreateEmployeeDto } from './dto/create-employee.dto';
import { UpdateEmployeeDto } from './dto/update-employee.dto';
import { EmployeeWithAccount, EmployeesService } from './employees.service';

@Controller('employees')
export class EmployeesController {
  constructor(private readonly employees: EmployeesService) {}

  @Get('me')
  async getMe(
    @CurrentAccount() account: AccountEntity,
  ): Promise<EmployeeWithAccount> {
    return this.employees.findForAccount(account);
  }

  @Get()
  @Roles('supervisor')
  findAll(): Promise<EmployeeWithAccount[]> {
    return this.employees.findAll();
  }

  @Post()
  @Roles('supervisor')
  create(@Body() input: CreateEmployeeDto): Promise<EmployeeEntity> {
    return this.employees.create(input);
  }

  @Post(':id/invitation-sent')
  @Roles('supervisor')
  recordInvitationSent(@Param('id') id: string): Promise<EmployeeEntity> {
    return this.employees.recordInvitationSent(id);
  }

  @Patch(':id')
  @Roles('supervisor')
  update(
    @Param('id') id: string,
    @Body() input: UpdateEmployeeDto,
  ): Promise<EmployeeEntity> {
    return this.employees.update(id, input);
  }

  @Delete(':id')
  @Roles('supervisor')
  async remove(@Param('id') id: string): Promise<void> {
    await this.employees.remove(id);
  }
}
