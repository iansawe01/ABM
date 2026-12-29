import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { AssignmentsModule } from './modules/assignments/assignments.module';
import { CapturesModule } from './modules/captures/captures.module';
import { EmployeesModule } from './modules/employees/employees.module';
import { AttendanceModule } from './modules/attendance/attendance.module';
import { MessagesModule } from './modules/messages/messages.module';
import { RetentionModule } from './modules/retention/retention.module';
import { ReviewsModule } from './modules/reviews/reviews.module';
import { HealthModule } from './health/health.module';
import { typeOrmOptions } from './database/typeorm-options';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    ScheduleModule.forRoot(),
    TypeOrmModule.forRoot(typeOrmOptions),
    AuthModule,
    HealthModule,
    EmployeesModule,
    AssignmentsModule,
    CapturesModule,
    AttendanceModule,
    ReviewsModule,
    MessagesModule,
    RetentionModule,
  ],
})
export class AppModule {}
