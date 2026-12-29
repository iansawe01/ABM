import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddEmployeeDistrict1770000001000 implements MigrationInterface {
  name = 'AddEmployeeDistrict1770000001000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "employees"
      ADD COLUMN "district" text NOT NULL DEFAULT 'Unassigned area'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "employees" DROP COLUMN "district"
    `);
  }
}
