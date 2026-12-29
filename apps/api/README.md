# ABM API

The NestJS REST API uses SQLite as the shared source of truth for the supervisor and field-user apps. Both apps can connect using a valid OIDC bearer token. The identity provider has not been selected, so sign-in is currently a manual token entry; the apps keep the token in memory only and clear it when disconnected or reloaded.

## Run locally

From the repository root:

```powershell
npm install
npm run db:migrate:api
npm run dev:api
```

The API listens on `http://127.0.0.1:3001` by default. `GET /api/health` checks the service and database. The SQLite file is created at `apps/api/data/abm.sqlite`, which is ignored by Git. Set `DATABASE_PATH` to a durable path before deployment and back it up.

Copy `apps/api/.env.example` to `apps/api/.env`. Configure `AUTH_ISSUER`, `AUTH_AUDIENCE`, and `AUTH_JWKS_URI` for an OIDC-compatible identity provider before using protected routes. The API validates signed JWTs and resolves the token subject to an active account row; without those settings or an account record, protected routes fail closed. Passwords are not stored by ABM.

## Connect the apps

- The supervisor web app defaults to `http://127.0.0.1:3001`. Override it with `NEXT_PUBLIC_ABM_API_URL`.
- The field app defaults to `http://127.0.0.1:3001`. Override it with `EXPO_PUBLIC_ABM_API_URL`.
- Paste a valid OIDC access token in each app's API connection panel. The token is held in memory only; re-enter it after disconnecting or reloading.
- For a physical device, set the field app URL to an API host reachable from that device, and add the app's origin to the API's `CORS_ORIGINS` allowlist.
- Sync and writes require a reachable API and a valid token. Failed writes are shown as errors; there is no offline write queue.

## Account bootstrap and employee invitations

Create a supervisor account using the OIDC subject from the selected identity provider:

```powershell
npm run account:provision --workspace=apps/api -- supervisor SUPERVISOR_OIDC_SUBJECT
```

For a field employee, create the profile, send the invitation through the identity provider, then call `POST /api/employees/:id/invitation-sent` with a supervisor token. After the employee accepts, provision the verified OIDC subject:

```powershell
npm run account:provision --workspace=apps/api -- field_user FIELD_USER_OIDC_SUBJECT EMPLOYEE_ID VERIFIED_EMAIL
```

The API records invitation state but does not deliver email or create provider invitations yet. Verify the subject, accepted invitation, and verified email in the identity provider before provisioning an account.

## Initial endpoints

All routes except `/api/health` require a valid bearer token linked to an active account.

- `GET/POST /api/employees`, `PATCH/DELETE /api/employees/:id`, `GET /api/employees/me`
- `POST /api/employees/:id/invitation-sent`
- `GET/POST /api/assignments`, `GET /api/assignments/:id`, `PATCH /api/assignments/:id/status`
- `POST /api/assignments/:assignmentId/targets/:targetId/capture`
- `GET /api/attendance?date=YYYY-MM-DD`, `PUT /api/attendance/:employeeId/:workDate`, `GET /api/attendance/me`
- `GET /api/assignments/:assignmentId/events`, `POST /api/assignments/:assignmentId/targets/:targetId/reviews`
- `GET/POST /api/assignments/:assignmentId/messages`, `PATCH /api/messages/:messageId/acknowledge`

Database changes are migration-based; entity synchronization is disabled. The daily retention job deletes approved assignment data 90 days after approval and attendance 90 days after its work date.
