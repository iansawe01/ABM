import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { entities } from './entities';
import { InitialSchema1770000000000 } from './migrations/1770000000000-InitialSchema';
import { databasePath } from './typeorm-options';

export const dataSource = new DataSource({
  type: 'better-sqlite3',
  database: databasePath(),
  entities,
  migrations: [InitialSchema1770000000000],
  migrationsRun: false,
  synchronize: false,
  logging: false,
  prepareDatabase: (database) => {
    database.pragma('foreign_keys = ON');
    database.pragma('journal_mode = WAL');
  },
});
