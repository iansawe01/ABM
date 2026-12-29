# ABM

ABM is a field-coordinate assignment and supervisor-verification app with a NestJS API.

- **Supervisor dashboard:** manage employee profiles and attendance, create assignments, change assignment status, review GPS captures, approve or request recapture, and message field employees.
- **Field-user app:** view assigned work, capture and sync two GPS positions, review assignment history on a **My work** page, acknowledge supervisor messages, and send replies.

Both interfaces use TypeScript. The supervisor dashboard is Next.js; the field app is React Native with Expo. When connected, employee profiles, assignments, attendance, GPS captures, reviews, and assignment messages sync through the API and persist in SQLite. Until connected, the apps remain usable in clearly labeled local demo mode. The API validates OIDC-compatible JWTs and fails closed; an identity provider has not yet been selected, so the apps currently accept a manually pasted access token in memory. Invitation delivery is not integrated. The map pin picker uses a non-geographic local illustration to generate approximate demo coordinates; do not use those coordinates as real field locations.

## Run locally

Install Node.js, then run `npm install` from the repository root.

- `npm run dev:supervisor` starts the supervisor dashboard.
- `npm run dev:field` starts the Expo field app; open it in Expo Go on a device or emulator.
- `npm run web:field` opens the field-user UI in a browser for a quick walkthrough.
- `npm run db:migrate:api` creates/updates the SQLite schema; `npm run dev:api` starts the API at `http://127.0.0.1:3001`.
- `npm run typecheck:supervisor`, `npm run typecheck:field`, and `npm run typecheck:api` check the TypeScript apps and API.

See [apps/api/README.md](apps/api/README.md) for API setup, app connection, authentication configuration, account provisioning, and endpoints. Protected API routes require a valid OIDC-compatible bearer token and a provisioned account. Both UIs request foreground location permission only when a GPS capture action is tapped. Sample-position controls are available only in demo mode.

See [PROJECT_PLAN.md](PROJECT_PLAN.md) for the product workflow, implementation phases, and remaining design decisions.
