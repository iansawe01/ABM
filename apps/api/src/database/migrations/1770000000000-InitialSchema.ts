import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1770000000000 implements MigrationInterface {
  name = 'InitialSchema1770000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "employees" (
        "id" text PRIMARY KEY NOT NULL,
        "display_name" text NOT NULL,
        "employee_number" text NOT NULL COLLATE NOCASE UNIQUE,
        "phone" text NOT NULL UNIQUE,
        "email" text NOT NULL COLLATE NOCASE UNIQUE,
        "invitation_state" text NOT NULL DEFAULT 'not_invited'
          CHECK ("invitation_state" IN ('not_invited', 'pending', 'accepted')),
        "invited_at" text,
        "created_at" text NOT NULL,
        "updated_at" text NOT NULL
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "employee_display_name_unique"
      ON "employees" (lower("display_name"))
    `);

    await queryRunner.query(`
      CREATE TABLE "accounts" (
        "id" text PRIMARY KEY NOT NULL,
        "subject" text NOT NULL UNIQUE,
        "role" text NOT NULL CHECK ("role" IN ('supervisor', 'field_user')),
        "employee_id" text UNIQUE,
        "state" text NOT NULL DEFAULT 'active'
          CHECK ("state" IN ('active', 'disabled')),
        "created_at" text NOT NULL,
        CHECK ("role" = 'supervisor' OR "employee_id" IS NOT NULL),
        FOREIGN KEY ("employee_id") REFERENCES "employees" ("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "assignments" (
        "id" text PRIMARY KEY NOT NULL,
        "employee_id" text NOT NULL,
        "created_by_account_id" text,
        "title" text NOT NULL,
        "area" text,
        "instructions" text NOT NULL,
        "scheduled_at" text NOT NULL,
        "deadline_at" text NOT NULL,
        "status" text NOT NULL DEFAULT 'in_progress'
          CHECK ("status" IN ('in_progress', 'awaiting_review', 'approved')),
        "approved_at" text,
        "created_at" text NOT NULL,
        "updated_at" text NOT NULL,
        CHECK ("deadline_at" >= "scheduled_at"),
        FOREIGN KEY ("employee_id") REFERENCES "employees" ("id") ON DELETE CASCADE,
        FOREIGN KEY ("created_by_account_id") REFERENCES "accounts" ("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "assignments_employee_status_index"
      ON "assignments" ("employee_id", "status")
    `);

    await queryRunner.query(`
      CREATE TABLE "targets" (
        "id" text PRIMARY KEY NOT NULL,
        "assignment_id" text NOT NULL,
        "slot" text NOT NULL CHECK ("slot" IN ('A', 'B')),
        "latitude" real NOT NULL CHECK ("latitude" BETWEEN -90 AND 90),
        "longitude" real NOT NULL CHECK ("longitude" BETWEEN -180 AND 180),
        UNIQUE ("assignment_id", "slot"),
        FOREIGN KEY ("assignment_id") REFERENCES "assignments" ("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "captures" (
        "id" text PRIMARY KEY NOT NULL,
        "target_id" text NOT NULL UNIQUE,
        "employee_id" text NOT NULL,
        "latitude" real NOT NULL CHECK ("latitude" BETWEEN -90 AND 90),
        "longitude" real NOT NULL CHECK ("longitude" BETWEEN -180 AND 180),
        "accuracy_meters" real NOT NULL CHECK ("accuracy_meters" >= 0),
        "captured_at" text NOT NULL,
        "submitted_at" text NOT NULL,
        FOREIGN KEY ("target_id") REFERENCES "targets" ("id") ON DELETE CASCADE,
        FOREIGN KEY ("employee_id") REFERENCES "employees" ("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "attendance" (
        "id" text PRIMARY KEY NOT NULL,
        "employee_id" text NOT NULL,
        "work_date" text NOT NULL CHECK (
          strftime('%w', "work_date") BETWEEN '1' AND '5'
        ),
        "status" text NOT NULL CHECK ("status" IN ('unmarked', 'worked', 'missed')),
        "marked_by_account_id" text,
        "marked_at" text,
        "updated_at" text NOT NULL,
        UNIQUE ("employee_id", "work_date"),
        FOREIGN KEY ("employee_id") REFERENCES "employees" ("id") ON DELETE CASCADE,
        FOREIGN KEY ("marked_by_account_id") REFERENCES "accounts" ("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "attendance_work_date_index" ON "attendance" ("work_date")
    `);

    await queryRunner.query(`
      CREATE TABLE "assignment_events" (
        "id" text PRIMARY KEY NOT NULL,
        "assignment_id" text NOT NULL,
        "target_id" text,
        "actor_account_id" text,
        "event_type" text NOT NULL CHECK (
          "event_type" IN ('status_changed', 'capture_accepted', 'recapture_requested')
        ),
        "previous_status" text,
        "next_status" text,
        "note" text,
        "occurred_at" text NOT NULL,
        FOREIGN KEY ("assignment_id") REFERENCES "assignments" ("id") ON DELETE CASCADE,
        FOREIGN KEY ("target_id") REFERENCES "targets" ("id") ON DELETE CASCADE,
        FOREIGN KEY ("actor_account_id") REFERENCES "accounts" ("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "assignment_events_assignment_index"
      ON "assignment_events" ("assignment_id", "occurred_at")
    `);

    await queryRunner.query(`
      CREATE TABLE "messages" (
        "id" text PRIMARY KEY NOT NULL,
        "assignment_id" text NOT NULL,
        "sender_account_id" text NOT NULL,
        "recipient_account_id" text NOT NULL,
        "body" text NOT NULL CHECK (length(trim("body")) BETWEEN 1 AND 5000),
        "sent_at" text NOT NULL,
        "acknowledged_at" text,
        CHECK ("sender_account_id" <> "recipient_account_id"),
        FOREIGN KEY ("assignment_id") REFERENCES "assignments" ("id") ON DELETE CASCADE,
        FOREIGN KEY ("sender_account_id") REFERENCES "accounts" ("id") ON DELETE CASCADE,
        FOREIGN KEY ("recipient_account_id") REFERENCES "accounts" ("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "messages_assignment_sent_index"
      ON "messages" ("assignment_id", "sent_at")
    `);

    await queryRunner.query(`
      CREATE TABLE "organization_settings" (
        "id" integer PRIMARY KEY NOT NULL CHECK ("id" = 1),
        "time_zone" text NOT NULL,
        "retention_days" integer NOT NULL DEFAULT 90 CHECK ("retention_days" > 0)
      )
    `);
    await queryRunner.query(`
      INSERT INTO "organization_settings" ("id", "time_zone", "retention_days")
      VALUES (1, 'UTC', 90)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "organization_settings"');
    await queryRunner.query('DROP TABLE "messages"');
    await queryRunner.query('DROP TABLE "assignment_events"');
    await queryRunner.query('DROP TABLE "attendance"');
    await queryRunner.query('DROP TABLE "captures"');
    await queryRunner.query('DROP TABLE "targets"');
    await queryRunner.query('DROP TABLE "assignments"');
    await queryRunner.query('DROP TABLE "accounts"');
    await queryRunner.query('DROP TABLE "employees"');
  }
}
