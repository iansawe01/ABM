import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { dataSource } from '../database/data-source';
import { AccountEntity, AccountRole } from '../database/entities/account.entity';
import { EmployeeEntity } from '../database/entities/employee.entity';

function readArguments(): {
  role: AccountRole;
  subject: string;
  employeeId: string | null;
  verifiedEmail: string | null;
} {
  const [roleInput, subject, employeeIdInput, verifiedEmailInput] =
    process.argv.slice(2);
  if (
    (roleInput !== 'supervisor' && roleInput !== 'field_user') ||
    !subject?.trim() ||
    (roleInput === 'field_user' &&
      (!employeeIdInput || !verifiedEmailInput)) ||
    (roleInput === 'supervisor' &&
      (employeeIdInput || verifiedEmailInput))
  ) {
    throw new Error(
      'Usage: npm run account:provision -- supervisor <oidc-subject> | field_user <oidc-subject> <employee-id> <verified-email>',
    );
  }

  return {
    role: roleInput,
    subject: subject.trim(),
    employeeId: employeeIdInput ?? null,
    verifiedEmail: verifiedEmailInput?.trim().toLowerCase() ?? null,
  };
}

async function provision(): Promise<void> {
  const input = readArguments();
  await dataSource.initialize();
  try {
    await dataSource.transaction(async (manager) => {
      const accounts = manager.getRepository(AccountEntity);
      if (await accounts.findOneBy({ subject: input.subject })) {
        throw new Error('An account already exists for this identity subject.');
      }

      if (input.role === 'field_user') {
        const employeeId = input.employeeId;
        if (!employeeId) {
          throw new Error('Field accounts require an employee profile ID.');
        }
        const employee = await manager
          .getRepository(EmployeeEntity)
          .findOneBy({ id: employeeId });
        if (
          !employee ||
          employee.invitationState !== 'pending' ||
          employee.email !== input.verifiedEmail
        ) {
          throw new Error(
            'Field accounts require an active employee with a pending invitation and matching verified email.',
          );
        }
      }

      const account = accounts.create({
        id: randomUUID(),
        subject: input.subject,
        role: input.role,
        employeeId: input.employeeId,
        state: 'active',
        createdAt: new Date().toISOString(),
      });
      await accounts.save(account);

      if (input.employeeId) {
        await manager.update(
          EmployeeEntity,
          { id: input.employeeId },
          {
            invitationState: 'accepted',
            updatedAt: new Date().toISOString(),
          },
        );
      }
    });
  } finally {
    await dataSource.destroy();
  }
}

void provision().catch((error: unknown) => {
  console.error('Account provisioning failed.', error);
  process.exitCode = 1;
});
