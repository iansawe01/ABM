import 'dotenv/config';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { entities } from './entities';
import { InitialSchema1770000000000 } from './migrations/1770000000000-InitialSchema';
import { AddEmployeeDistrict1770000001000 } from './migrations/1770000001000-AddEmployeeDistrict';

export function databasePath(
  configuredPath = process.env.DATABASE_PATH ?? 'data/abm.sqlite',
): string {
  const path = resolve(process.cwd(), configuredPath);
  mkdirSync(dirname(path), { recursive: true });
  return path;
}

export const typeOrmOptions: TypeOrmModuleOptions = {
  type: 'better-sqlite3',
  database: databasePath(),
  entities,
  migrations: [InitialSchema1770000000000, AddEmployeeDistrict1770000001000],
  migrationsRun: false,
  synchronize: false,
  logging: false,
  prepareDatabase: (database) => {
    database.pragma('foreign_keys = ON');
    database.pragma('journal_mode = WAL');
  },
};
