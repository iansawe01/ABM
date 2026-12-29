import { dataSource } from './data-source';

async function migrate(): Promise<void> {
  await dataSource.initialize();
  try {
    await dataSource.runMigrations();
  } finally {
    await dataSource.destroy();
  }
}

void migrate().catch((error: unknown) => {
  console.error('Database migration failed.', error);
  process.exitCode = 1;
});
