# ABM Project Plan

> **Status:** The first API increment is implemented and both apps have provider-neutral API sync wiring. When connected with a valid OIDC token, employee profiles, assignments, attendance, GPS captures, review actions, messages, acknowledgements, and field activity use the API. Without a configured identity provider and provisioned account, the apps remain in local demo mode; provider-backed sign-in and a real authenticated end-to-end check are still pending.

## Project summary

ABM is planned as a field-coordinate assignment and verification app. A supervisor creates assignments containing two target coordinates and assigns them to field users. A field user visits the assigned locations and captures GPS positions. The supervisor reviews the submitted positions against the targets on an aerial map.

## Confirmed requirements

- The product serves one organization.
- The app has two roles: **supervisor** and **field user**.
- Each assignment belongs to one field employee and contains exactly two target locations.
- Supervisors set a scheduled visit time and a completion deadline, create assignments, and review submitted work. Assignment statuses are **In progress**, **Awaiting review**, and **Approved**.
- Supervisors recruit employees by creating a profile and then inviting the employee to activate an account. The required profile fields are display name, ID number, phone number, and email; all four must be unique within the organization.
- Supervisors can update employee details. Removing an employee revokes their account and permanently deletes their profile and all linked operational records.
- Employees work Monday–Friday. Supervisors mark each workday **Unmarked**, **Worked**, or **Missed**; field users can view but not edit their own attendance.
- Field users can view the assignment and GPS data they have worked on.
- Each field user submits one GPS capture for each target. A recapture replaces that target's previous coordinates; continuous GPS history is not retained.
- Supervisors review capture outcomes and may approve a capture or request a recapture. Assignment queue status is separate from capture-review decisions.
- Assignment-linked text messages are persisted with read acknowledgements. Attachments and realtime delivery are not in the initial backend scope.
- Approved assignment data, including targets, latest captures, review history, and assignment messages, is retained for 90 days after approval. Attendance is retained for 90 days after its work date. Employee deletion removes linked data immediately.
- For the UI prototype, use the proposed TypeScript stack: Expo/React Native for field users and Next.js for supervisors.

## Current UI scope

- The supervisor screen demonstrates sample assignments, assignment creation, coordinate comparison, and approve/request-recapture actions.
- Supervisors can set assignment status to In progress, Awaiting review, or Approved; requesting recapture remains a separate review action.
- Supervisors can capture both assignment targets using their own device GPS and use those coordinates to prefill the assignment form.
- The supervisor UI includes local message composition, quick-message templates, per-assignment message history, and team contact actions.
- The supervisor UI tracks five Monday–Friday workday slots per employee and lets supervisors mark eligible days as worked or missed.
- Supervisors can add, edit, and remove field-employee profiles with required display name, ID number, phone, and email fields; work area is optional.
- Supervisors can enter target coordinates manually, use their device GPS, or select pins in a non-networked illustrative demo map. The demo map produces approximate sample coordinates and is not suitable for real field locations.
- The field app demonstrates foreground GPS capture for two assigned points, capture accuracy, retry, a sample supervisor update, acknowledgement, local reply controls, and a My work page for reviewing target and captured coordinates.
- The map panels are illustrative previews. No real geographic map or aerial imagery provider is connected; map provider selection remains open for a later phase.
- Sample employee profiles, records, and actions remain available in clearly labeled local demo mode.
- When connected, the apps use the API as the source of truth. Access tokens are entered manually, held in memory only, and cleared when the user disconnects or reloads.
- OIDC provider selection, automated invitation delivery, offline write queueing, production hosting, durable backups, and real map imagery remain out of scope until their decisions are made.

## Backend architecture decisions

- **API:** A separate TypeScript **NestJS** service with a **REST/JSON** interface, shared by the supervisor and field-user apps.
- **Database:** **SQLite**, initially deployed with one API instance, durable database storage, and backups. Ephemeral storage and multiple API instances are not part of this deployment assumption; reassess the database if those become requirements.
- **Authentication:** The API validates OIDC-compatible JWTs using issuer, audience, and JWKS configuration and resolves subjects to active account records. The identity provider and invitation-delivery integration remain undecided; initial accounts are provisioned by a trusted operator. Do not store passwords in ABM.
- **Persistence:** TypeORM with the `better-sqlite3` driver and explicit migrations; schema synchronization is disabled.
- **Organization time:** Store timestamps in UTC and render schedule values in the organization timezone. The database bootstraps to UTC until the actual timezone is selected.
- **Coordinates:** Store target and latest capture latitude/longitude and capture accuracy. Do not keep superseded capture coordinates or continuous location history.
- **Retention:** Run scheduled deletion for approved assignment data 90 days after approval and attendance 90 days after the work date. Employee removal triggers immediate deletion of linked records and account access.

## Backend data model

This logical model is implemented in the initial migration and API entities.

| Entity | Stored data and constraints |
|---|---|
| `OrganizationSettings` | Single-organization timezone and the 90-day retention settings. The actual timezone is an open decision. |
| `Account` | External authentication subject, role (`supervisor` or `field_user`), and access state. Linked to an employee profile after invitation acceptance; no password field. |
| `Employee` | Display name, ID number, phone, email, invitation/access state, and optional linked account. Name, ID number, phone, and email are unique within the organization. |
| `Assignment` | One employee, creating supervisor, title/area, instructions, scheduled visit time, completion deadline, status, and timestamps. Store timestamps in UTC; show them in the organization timezone. |
| `Target` | Exactly two per assignment, labeled A and B, each with target latitude/longitude. Validate the two-target rule when creating an assignment. |
| `Capture` | One current row per target: captured latitude/longitude, GPS accuracy, capture time, submission time, and submitting employee. A recapture replaces the row for that target. |
| `Attendance` | One row per employee per Monday–Friday work date; status is `unmarked`, `worked`, or `missed`, with the supervisor who marked it and the last-updated time. |
| `AssignmentEvent` | Assignment status changes and capture-review decisions, including actor, event type, optional target, optional note, and time. Keep review history for 90 days; never copy coordinates into event history. |
| `Message` | Assignment, sender, recipient, text body, sent time, and read/acknowledged time. Text only; no attachment storage or realtime-delivery guarantee. |

### Relationships and access

- An organization has employee profiles, accounts, assignments, and settings.
- An assignment has exactly one assigned employee, two targets, status/review events, and assignment messages. Each target has at most one current capture.
- An employee has attendance rows and may have a linked account. Supervisors can access organization records; a field user can access only their own profile, assignments, captures, attendance, and messages.
- Removing an employee revokes the linked account and hard-deletes the profile and all linked assignments, targets, captures, attendance, review events, and messages.
- Do not store passwords, continuous GPS traces, superseded capture coordinates, or message attachments in the initial design.

## Selected UI technology direction

Use **TypeScript** for both UI applications.

- **Field-user app:** React Native with Expo for a mobile-first GPS capture experience.
- **Supervisor UI:** Next.js for the assignment and review dashboard.
- Both apps use a shared typed API client for connected operations; separate local demo data remains the disconnected fallback.
- Authentication uses the planned OIDC/JWT boundary, but the provider is not selected. A user must paste a valid access token after the API is configured and the corresponding account is provisioned.
- The attendance prototype and reviewed backend model use Monday–Friday as the workweek.
- Map provider selection remains open; current map artwork and pin-to-coordinate mapping are only placeholders.

## Proposed roles and workflow

### Supervisor

- Create an employee profile, then invite the employee to activate an account.
- Create an assignment for one field employee with exactly two target coordinates, a scheduled visit time, and a completion deadline.
- Mark each employee's Monday–Friday attendance as unmarked, worked, or missed.
- View submitted assignments awaiting review.
- Compare target and captured positions on an aerial map.
- Approve a capture or request a recapture; change the separate assignment status.
- Update employee details or remove an employee and their linked records.

### Field user

- View only their own profile, assignments, captures, attendance, and assignment messages.
- Visit each assigned location and capture its GPS position.
- Review the captured points and submit them for supervisor review.
- Revisit a point if the supervisor requests a recapture.

### Connected application and data flow

Authentication provider, production map provider, review thresholds, and detailed error handling remain open decisions. This diagram describes the connected flow; the UI falls back to local demo data when disconnected.

```mermaid
flowchart TD
    subgraph Supervisor
        S1[Create employee profile]
        S2[Invite employee to activate account]
        S3[Create assignment for one employee with two targets]
        S4[Mark weekday attendance]
        S5[Review submitted captures]
        S6[Remove employee]
    end
    subgraph FieldUser
        F1[Accept invitation and sign in]
        F2[Open own assigned work]
        F3{Location permission available?}
        F6[Explain permission need and offer retry]
        F4[Capture target A and target B]
        F5[Read assignment messages and acknowledge]
    end
    subgraph API
        A1[Check role and record ownership]
        A2[Validate assignment has exactly two targets]
        A3[Save profile, assignment, attendance, and messages]
        A4[Replace latest capture for each target]
        A5[Record review/status event without old coordinates]
        A6[Delete approved assignment data after 90 days and attendance after work date]
        A7[Revoke account and immediately delete employee-linked data]
        DB[(SQLite on durable storage)]
    end
    S1 --> A1 --> A3 --> DB
    S2 --> F1 --> A1
    S3 --> A1 --> A2 --> A3 --> DB
    DB --> F2 --> A1 --> F3
    F3 -- No --> F6 --> F3
    F3 -- Yes --> F4 --> A1 --> A4 --> DB
    A4 --> S5
    S5 --> A1 --> A5 --> DB
    A5 -->|Approved: retain for 90 days| A6 --> DB
    A5 -->|Recapture requested| F2
    S4 --> A1 --> A3
    F2 --> F5 --> A1 --> A3
    S6 --> A1 --> A7 --> DB
```

## Proposed project structure

The two UI app directories, `apps/api` service, and shared API client are in place. Provider-specific sign-in and production deployment remain planned.

| Candidate path | Proposed responsibility |
|---|---|
| `README.md` | Explain the product, roles, current development status, and link to this plan. |
| `PROJECT_PLAN.md` | Record confirmed requirements, decisions, open questions, and development phases. |
| `apps/field-user/` | Existing Expo mobile app: assigned work, GPS capture, and submission. |
| `apps/supervisor/` | Existing Next.js web app: employee roster, assignments, attendance, messages, and review. |
| `apps/api/src/main.ts` and `apps/api/src/app.module.ts` | NestJS service bootstrap, validation, and module wiring. |
| `apps/api/src/auth/` | Provider-neutral JWT validation, account resolution, and role guards; identity-provider configuration remains open. |
| `apps/api/src/modules/employees/` | Employee profile create/update/delete and externally sent invitation status. |
| `apps/api/src/modules/assignments/` | Assignment creation, one assignee, schedule/deadline validation, and exactly two targets. |
| `apps/api/src/modules/captures/` | GPS capture submission, accuracy metadata, and latest-capture replacement. |
| `apps/api/src/modules/attendance/` | Monday–Friday attendance records and supervisor marking. |
| `apps/api/src/modules/reviews/` | Assignment status and capture-review decisions, without coordinate snapshots. |
| `apps/api/src/modules/messages/` | Persisted assignment-linked text messages and acknowledgements. |
| `apps/api/src/modules/retention/` | Scheduled deletion of expired assignment data and attendance. |
| `apps/api/src/database/` | TypeORM entities, SQLite configuration, and schema migrations. |
| `apps/api/test/` | SQLite-backed workflow tests for ownership, assignment, capture, attendance, retention, and deletion rules. |
| `apps/api/README.md` | API setup, auth configuration, account provisioning, and endpoint notes. |
| Each `apps/api/src/modules/<module>/` | Follow NestJS feature structure with `<module>.module.ts`, `<module>.controller.ts`, `<module>.service.ts`, validated request DTOs, and focused tests. |
| `apps/api/test/` | API unit and integration tests, especially role/ownership enforcement and retention behavior. |
| `packages/api-client/` | Shared typed REST client and API request/response contracts used by both apps. |
| Root `package.json` | Registers the API and shared client as npm workspaces and provides app/API typecheck, build, test, and migration scripts. |

## Development roadmap

The API and both clients are implemented. Until authentication and account provisioning are configured, user actions against protected endpoints cannot be exercised through a real signed-in cross-role session; the local demos remain available.

| Phase | Work and deliverable | Exit check |
|---|---|---|
| 1. Build the API foundation and core modules | NestJS bootstrap, TypeORM migrations, JWT account/role checks, employee profiles, assignments/targets, captures, attendance, reviews, messages, and retention job. | Implemented; API typecheck/build and SQLite workflow tests pass, and protected routes fail closed without a valid token/account. |
| 2. Connect both apps | Shared typed API client; API-backed employee profiles, assignments, captures, attendance, reviews, messages, acknowledgements, and field activity, with explicit demo mode when disconnected. | Integration is implemented and typechecked. A real authenticated cross-role round-trip still needs configured identity-provider tokens and provisioned accounts. |
| 3. Finish identity and deployment choices | Select OIDC provider and automated invite delivery, organization timezone, durable hosting/backup approach, and restore procedure. | Account activation is provider-backed; SQLite persistence and recovery are operationally verified. |
| 4. Verify operations and rollout | Test retention deletion, account revocation, backup/restore, GPS capture, map behavior, and agreed devices. | Restore and deletion behavior are verified before production use. |

## Open decisions

1. What does **ABM** stand for, and who will use the app?
2. Which IANA timezone should the organization use?
3. Which authentication provider and invitation-delivery/expiry flow should be used?
4. Which host provides durable SQLite storage, scheduled backups, and a verified restore path?
5. Which map/aerial imagery provider meets coverage, licensing, attribution, privacy, and field-connectivity requirements?
6. What GPS accuracy and target-to-capture distance should supervisors see, and should thresholds warn or block submission?
7. What network availability is expected in the field? Is offline capture or later synchronization required?
8. Should the shared TypeScript API contracts remain handwritten or be generated from an API specification?
9. Which test devices, accessibility needs, and release process should the pilot target?
10. Confirm the agreed profile uniqueness and 90-day retention policies against organizational/legal requirements before production.

## Recommended next step

Select and configure the OIDC provider, provision test supervisor and field-user accounts, and verify a real cross-role workflow: create an assignment, capture both points, review or request a recapture, acknowledge messages, and confirm persisted attendance/history. Then decide production hosting, backups, organization timezone, and map provider before rollout.
