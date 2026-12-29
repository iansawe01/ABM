# ABMGPS Project Skeleton

This is the current repository layout, not an empty starter template. It shows where the user interfaces, API, database, and shared client live.

## Repository map

```text
ABMGPS/
├── README.md                         # Project overview and local run commands
├── PROJECT_PLAN.md                   # Requirements, architecture, open decisions, roadmap
├── package.json                      # npm workspaces and root development scripts
├── package-lock.json                 # Locked dependency versions
├── apps/
│   ├── field-user/                   # Expo / React Native field-user application
│   │   ├── App.tsx                   # Screens, assignment selection, GPS, messages, My work
│   │   ├── index.ts                  # Expo application entry point
│   │   ├── app.json                  # Expo application configuration
│   │   └── assets/                   # App icons and splash assets
│   ├── supervisor/                   # Next.js supervisor dashboard
│   │   └── src/
│   │       ├── app/
│   │       │   ├── page.tsx          # Assignment queue, review, roster, attendance, API sync
│   │       │   ├── page.module.css   # Dashboard styles
│   │       │   ├── layout.tsx        # Root page layout and metadata
│   │       │   └── components/       # Reusable supervisor UI components
│   │       └── lib/
│   │           └── demo-data.ts      # Local fallback/demo records and shared UI types
│   └── api/                          # NestJS REST API and SQLite persistence
│       ├── README.md                 # API setup, authentication, account provisioning
│       ├── .env.example              # Environment variable template (no credentials)
│       ├── src/
│       │   ├── main.ts               # Server startup, validation, CORS
│       │   ├── app.module.ts         # API module composition
│       │   ├── auth/                 # JWT verification, account lookup, role guards
│       │   ├── database/
│       │   │   ├── entities/         # Account, employee, assignment, capture, and other records
│       │   │   └── migrations/       # Versioned SQLite schema changes
│       │   ├── health/               # Public service/database health endpoint
│       │   ├── modules/
│       │   │   ├── employees/        # Employee profiles and invitations
│       │   │   ├── assignments/      # Assignments and target locations
│       │   │   ├── captures/         # Field GPS submissions
│       │   │   ├── attendance/       # Workday attendance
│       │   │   ├── reviews/          # Capture review decisions and events
│       │   │   ├── messages/         # Assignment conversations and acknowledgements
│       │   │   └── retention/        # Scheduled deletion of expired records
│       │   └── scripts/              # Trusted operator account-provisioning utility
│       └── test/                     # API workflow and database behavior tests
└── packages/
    └── api-client/
        └── src/
            └── index.ts              # Shared typed API client and request/response types
```

## How the parts connect

```mermaid
flowchart LR
    Supervisor[Supervisor dashboard]
    Field[Field-user app]
    Client[Shared typed API client]
    API[NestJS REST API]
    DB[(SQLite database)]
    Identity[OIDC identity provider]

    Supervisor --> Client
    Field --> Client
    Client -->|Authenticated API requests| API
    API --> DB
    API -. verifies signed tokens .-> Identity
```

## Main project flow

```mermaid
flowchart TD
    A[Supervisor manages employee profiles] --> B[Create assignment with two target pins]
    B --> C[Assignment saved by API]
    C --> D[Field user selects assigned work]
    D --> E[Capture GPS at target A and target B]
    E --> F[Captures saved for supervisor review]
    F --> G{Supervisor decision}
    G -->|Approve| H[Assignment approved]
    G -->|Request recapture| I[Field user revisits requested target]
    I --> E
    H --> J[Activity remains available under retention policy]
```

## Where to start

- **Run the project:** follow the root `README.md`.
- **Understand product decisions:** read `PROJECT_PLAN.md`.
- **Change field-user screens or GPS behavior:** start in `apps/field-user/App.tsx`.
- **Change supervisor workflows:** start in `apps/supervisor/src/app/page.tsx`.
- **Change API behavior:** edit the relevant feature under `apps/api/src/modules/`.
- **Change stored schema:** add a migration under `apps/api/src/database/migrations/`; entity synchronization is disabled.
- **Change shared API calls or types:** edit `packages/api-client/src/index.ts`.

The identity provider and invitation delivery are not selected yet. Until valid provider settings and provisioned accounts are available, the apps can still run in clearly labeled local demo mode.
