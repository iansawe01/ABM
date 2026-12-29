import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { entities } from '../src/database/entities';
import { AccountEntity } from '../src/database/entities/account.entity';
import { AssignmentEntity } from '../src/database/entities/assignment.entity';
import { AssignmentEventEntity } from '../src/database/entities/assignment-event.entity';
import { AttendanceEntity } from '../src/database/entities/attendance.entity';
import { CaptureEntity } from '../src/database/entities/capture.entity';
import { EmployeeEntity } from '../src/database/entities/employee.entity';
import { MessageEntity } from '../src/database/entities/message.entity';
import { OrganizationSettingsEntity } from '../src/database/entities/organization-settings.entity';
import { TargetEntity } from '../src/database/entities/target.entity';
import { AddEmployeeDistrict1770000001000 } from '../src/database/migrations/1770000001000-AddEmployeeDistrict';
import { InitialSchema1770000000000 } from '../src/database/migrations/1770000000000-InitialSchema';
import { AssignmentsService } from '../src/modules/assignments/assignments.service';
import { AttendanceService } from '../src/modules/attendance/attendance.service';
import { CapturesService } from '../src/modules/captures/captures.service';
import { EmployeesService } from '../src/modules/employees/employees.service';
import { MessagesService } from '../src/modules/messages/messages.service';
import { RetentionService } from '../src/modules/retention/retention.service';
import { ReviewsService } from '../src/modules/reviews/reviews.service';

test('backend modules enforce assignment, access, attendance, and retention rules', async () => {
  const dataSource = new DataSource({
    type: 'better-sqlite3',
    database: ':memory:',
    entities,
    migrations: [
      InitialSchema1770000000000,
      AddEmployeeDistrict1770000001000,
    ],
    synchronize: false,
    logging: false,
    prepareDatabase: (database) => {
      database.pragma('foreign_keys = ON');
    },
  });

  let initialized = false;
  try {
    await dataSource.initialize();
    initialized = true;
    try {
      await dataSource.runMigrations();
    } catch (error) {
      console.error('Failed to apply test database migrations.', error);
      throw error;
    }
    const employees = dataSource.getRepository(EmployeeEntity);
    const accounts = dataSource.getRepository(AccountEntity);
    const employeeService = new EmployeesService(dataSource, employees);
    const employee = await employeeService.create({
      displayName: 'Jordan Field',
      employeeNumber: 'EMP-001',
      phone: '+15550000001',
      email: 'jordan@example.test',
    });
    assert.equal(employee.district, 'Unassigned area');

    await assert.rejects(
      employeeService.create({
        displayName: 'jOrDaN fIeLd',
        employeeNumber: 'EMP-002',
        phone: '+15550000002',
        email: 'jordan2@example.test',
      }),
      (error: unknown) => error instanceof ConflictException,
    );
    await assert.rejects(
      employeeService.create({
        displayName: 'Another Employee',
        employeeNumber: 'EMP-003',
        phone: '+1 (555) 000-0001',
        email: 'another@example.test',
      }),
      (error: unknown) => error instanceof ConflictException,
    );

    const supervisor = await accounts.save({
      id: 'account-supervisor',
      subject: 'oidc-supervisor',
      role: 'supervisor',
      employeeId: null,
      state: 'active',
      createdAt: new Date().toISOString(),
    });
    await employeeService.recordInvitationSent(employee.id);
    const fieldAccount = await accounts.save({
      id: 'account-field',
      subject: 'oidc-field',
      role: 'field_user',
      employeeId: employee.id,
      state: 'active',
      createdAt: new Date().toISOString(),
    });

    const assignments = new AssignmentsService(
      dataSource,
      dataSource.getRepository(AssignmentEntity),
      employees,
      dataSource.getRepository(TargetEntity),
      dataSource.getRepository(CaptureEntity),
    );
    const assignment = await assignments.create(
      {
        employeeId: employee.id,
        title: 'North plot check',
        instructions: 'Capture both target points.',
        scheduledAt: '2026-12-28T09:00:00-05:00',
        deadlineAt: '2026-12-28T12:00:00-05:00',
        targets: [
          { slot: 'A', latitude: 40.1, longitude: -73.9 },
          { slot: 'B', latitude: 40.2, longitude: -73.8 },
        ],
      },
      supervisor,
    );
    assert.deepEqual(
      assignment.targets.map((target) => target.slot),
      ['A', 'B'],
    );
    assert.equal(assignment.scheduledAt, '2026-12-28T14:00:00.000Z');

    await assert.rejects(
      assignments.create(
        {
          employeeId: employee.id,
          title: 'Invalid target pair',
          instructions: 'Must have A and B.',
          scheduledAt: '2026-12-28T09:00:00Z',
          deadlineAt: '2026-12-28T10:00:00Z',
          targets: [
            { slot: 'A', latitude: 40.1, longitude: -73.9 },
            { slot: 'A', latitude: 40.2, longitude: -73.8 },
          ],
        },
        supervisor,
      ),
      (error: unknown) => error instanceof UnprocessableEntityException,
    );

    const captureService = new CapturesService(
      dataSource,
      dataSource.getRepository(AssignmentEntity),
      dataSource.getRepository(TargetEntity),
      dataSource.getRepository(CaptureEntity),
    );
    const targetA = assignment.targets.find((target) => target.slot === 'A');
    const targetB = assignment.targets.find((target) => target.slot === 'B');
    assert.ok(targetA);
    assert.ok(targetB);

    await captureService.submit(
      assignment.id,
      targetA.id,
      {
        latitude: 40.1001,
        longitude: -73.9001,
        accuracyMeters: 6.5,
        capturedAt: '2026-12-28T09:30:00-05:00',
      },
      fieldAccount,
    );
    const latestCapture = await captureService.submit(
      assignment.id,
      targetA.id,
      {
        latitude: 40.1002,
        longitude: -73.9002,
        accuracyMeters: 4.2,
        capturedAt: '2026-12-28T09:35:00-05:00',
      },
      fieldAccount,
    );
    assert.equal(latestCapture.latitude, 40.1002);
    assert.equal(
      await dataSource.getRepository(CaptureEntity).countBy({ targetId: targetA.id }),
      1,
    );
    assert.equal(
      (await assignments.findOne(assignment.id, supervisor)).status,
      'in_progress',
    );
    await captureService.submit(
      assignment.id,
      targetB.id,
      {
        latitude: 40.2001,
        longitude: -73.8001,
        accuracyMeters: 5.8,
        capturedAt: '2026-12-28T09:45:00-05:00',
      },
      fieldAccount,
    );
    assert.equal(
      (await assignments.findOne(assignment.id, supervisor)).status,
      'awaiting_review',
    );

    const otherEmployee = await employeeService.create({
      displayName: 'Taylor Field',
      employeeNumber: 'EMP-002',
      phone: '+15550000003',
      email: 'taylor@example.test',
    });
    const otherAccount = await accounts.save({
      id: 'account-other-field',
      subject: 'oidc-other-field',
      role: 'field_user',
      employeeId: otherEmployee.id,
      state: 'active',
      createdAt: new Date().toISOString(),
    });
    await assert.rejects(
      assignments.findOne(assignment.id, otherAccount),
      (error: unknown) => error instanceof ForbiddenException,
    );

    const attendance = new AttendanceService(
      dataSource,
      dataSource.getRepository(AttendanceEntity),
      employees,
    );
    const monday = '2026-12-21';
    const dailyRows = await attendance.findForDate(monday);
    assert.equal(dailyRows.length, 2);
    assert.equal(dailyRows[0].status, 'unmarked');
    await attendance.mark(
      employee.id,
      monday,
      { status: 'worked' },
      supervisor,
    );
    assert.equal(
      (await attendance.findForAccount(fieldAccount))[0].status,
      'worked',
    );

    const messages = new MessagesService(
      assignments,
      accounts,
      dataSource.getRepository(MessageEntity),
    );
    const message = await messages.send(
      assignment.id,
      { recipientAccountId: supervisor.id, body: 'Both points are submitted.' },
      fieldAccount,
    );
    const acknowledged = await messages.acknowledge(message.id, supervisor);
    assert.ok(acknowledged.acknowledgedAt);

    const reviews = new ReviewsService(
      assignments,
      dataSource.getRepository(AssignmentEventEntity),
      dataSource.getRepository(CaptureEntity),
      dataSource.getRepository(TargetEntity),
    );
    const review = await reviews.create(
      assignment.id,
      targetA.id,
      { outcome: 'accepted', note: 'Within expected range.' },
      supervisor,
    );
    assert.equal(review.eventType, 'capture_accepted');
    assert.equal('latitude' in review, false);

    await assignments.updateStatus(assignment.id, 'approved', supervisor);
    const retention = new RetentionService(
      dataSource,
      dataSource.getRepository(OrganizationSettingsEntity),
    );
    const cleanup = await retention.cleanupExpiredData(
      new Date(Date.now() + 91 * 24 * 60 * 60 * 1000),
    );
    assert.equal(cleanup.assignmentsDeleted, 1);
    assert.equal(cleanup.attendanceRowsDeleted, 2);

    const secondAssignment = await assignments.create(
      {
        employeeId: otherEmployee.id,
        title: 'South plot check',
        instructions: 'Capture both target points.',
        scheduledAt: '2026-12-29T09:00:00Z',
        deadlineAt: '2026-12-29T12:00:00Z',
        targets: [
          { slot: 'A', latitude: 39.1, longitude: -72.9 },
          { slot: 'B', latitude: 39.2, longitude: -72.8 },
        ],
      },
      supervisor,
    );
    const secondTarget = secondAssignment.targets[0];
    await captureService.submit(
      secondAssignment.id,
      secondTarget.id,
      {
        latitude: 39.1001,
        longitude: -72.9001,
        accuracyMeters: 5,
        capturedAt: '2026-12-29T09:30:00Z',
      },
      otherAccount,
    );
    await attendance.mark(
      otherEmployee.id,
      monday,
      { status: 'missed' },
      supervisor,
    );
    await messages.send(
      secondAssignment.id,
      { recipientAccountId: supervisor.id, body: 'I need to revisit target A.' },
      otherAccount,
    );
    await reviews.create(
      secondAssignment.id,
      secondTarget.id,
      { outcome: 'recapture_requested', note: 'Please retry this point.' },
      supervisor,
    );

    const employeeDeletion = new EmployeesService(dataSource, employees);
    await employeeDeletion.remove(otherEmployee.id);
    assert.equal(await employees.countBy({ id: otherEmployee.id }), 0);
    assert.equal(
      await accounts.countBy({ id: otherAccount.id }),
      0,
    );
    assert.equal(
      await dataSource
        .getRepository(AssignmentEntity)
        .countBy({ id: secondAssignment.id }),
      0,
    );
    assert.equal(
      await dataSource
        .getRepository(CaptureEntity)
        .countBy({ targetId: secondTarget.id }),
      0,
    );
    assert.equal(
      await dataSource
        .getRepository(TargetEntity)
        .countBy({ assignmentId: secondAssignment.id }),
      0,
    );
    assert.equal(
      await dataSource
        .getRepository(AttendanceEntity)
        .countBy({ employeeId: otherEmployee.id }),
      0,
    );
    assert.equal(
      await dataSource
        .getRepository(AssignmentEventEntity)
        .countBy({ assignmentId: secondAssignment.id }),
      0,
    );
    assert.equal(
      await dataSource
        .getRepository(MessageEntity)
        .countBy({ assignmentId: secondAssignment.id }),
      0,
    );

    await assert.rejects(
      attendance.findForDate('2026-12-26'),
      (error: unknown) => error instanceof BadRequestException,
    );
  } catch (error) {
    console.error('Core workflow test failed.', error);
    throw error;
  } finally {
    if (initialized) {
      await dataSource.destroy();
    }
  }
});
