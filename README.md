# ABM

ABM is a frontend prototype for field-coordinate assignments and supervisor verification.

- **Supervisor dashboard:** manage field-employee profiles, track five Monday–Friday workdays per employee as worked or missed, create sample assignments, capture target coordinates with supervisor GPS, review mock GPS captures, approve or request recapture, and compose local demo messages.
- **Field-user app:** capture two device GPS positions, review assignment coordinates on a **My work** page, acknowledge a sample supervisor update, and draft local demo replies.

Both interfaces use TypeScript. The supervisor dashboard is Next.js; the field app is React Native with Expo. Employee profiles, attendance marks, work records, messages, and replies use local demo data only; nothing is delivered between apps, and there is no backend, database, authentication, or connected map imagery.

## Run locally

Install Node.js, then run `npm install` from the repository root.

- `npm run dev:supervisor` starts the supervisor dashboard.
- `npm run dev:field` starts the Expo field app; open it in Expo Go on a device or emulator.
- `npm run web:field` opens the field-user UI in a browser for a quick walkthrough.
- `npm run typecheck:supervisor` and `npm run typecheck:field` check the TypeScript apps.

Both apps request foreground location permission only when a GPS capture action is tapped. Sample-position controls are also available for UI walkthroughs.

See [PROJECT_PLAN.md](PROJECT_PLAN.md) for the product workflow, implementation phases, and remaining design decisions.
