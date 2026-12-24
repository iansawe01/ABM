# ABM Project Plan

> **Status:** Frontend UI prototype. The supervisor dashboard and field-user capture flow use local demo state. Backend, database, and authentication are explicitly out of scope for this phase.

## Project summary

ABM is planned as a field-coordinate assignment and verification app. A supervisor creates assignments containing two target coordinates and assigns them to field users. A field user visits the assigned locations and captures GPS positions. The supervisor reviews the submitted positions against the targets on an aerial map.

## Confirmed requirements

- The app has two roles: **supervisor** and **field user**.
- Supervisors create assignments with target coordinates, assign work to field users, and review submitted work.
- Supervisors can recruit/sign up field employees and update or delete their details; ID number, phone number, and email are required. The UI also requires a display name so employees can be identified in assignment lists.
- Field employees are limited to five workdays per week. Supervisors mark each workday as worked or missed.
- Field users can view the assignment and GPS data they have worked on.
- Each field user captures two GPS positions for the assigned coordinates.
- Supervisors use an aerial view to check whether the captured positions correspond to the assigned target coordinates.
- For the UI prototype, use the proposed TypeScript stack: Expo/React Native for field users and Next.js for supervisors.

## Current UI scope

- The supervisor screen demonstrates sample assignments, assignment creation, coordinate comparison, and approve/request-recapture actions.
- Supervisors can capture both assignment targets using their own device GPS and use those coordinates to prefill the assignment form.
- The supervisor UI includes local message composition, quick-message templates, per-assignment message history, and team contact actions.
- The supervisor UI tracks five Monday–Friday workday slots per employee and lets supervisors mark eligible days as worked or missed.
- Supervisors can add, edit, and remove field-employee profiles with required display name, ID number, phone, and email fields; work area is optional.
- The field app demonstrates foreground GPS capture for two assigned points, capture accuracy, retry, a sample supervisor update, acknowledgement, local reply controls, and a My work page for reviewing target and captured coordinates.
- The map panels are illustrative previews. No real aerial imagery provider is connected.
- Sample employee profiles, records, and actions live only in front-end state; supervisor messages and field-user replies are separate local demos and are not delivered between apps or saved on a server.
- Backend, database, authentication, user accounts, and cross-device synchronization are not being built in this phase.

## Proposed MVP behavior

These are recommendations to make the confirmed goal concrete; they are not additional user-approved requirements.

- Treat one assignment as a pair of target locations and associate it with one or more field users, if multiple assignees are needed.
- Let a supervisor define the target locations on a map or by entering coordinates; choose the input method during design.
- Present assigned work to the field user and collect one GPS capture for each target location.
- Show the GPS accuracy reported by the device and let the user retry a capture before submitting.
- Give supervisors a review screen that distinguishes assigned target coordinates from field-user captures on an aerial map. Showing the distance between each pair is recommended.
- Keep the final review decision with the supervisor. An automatic distance threshold may flag a mismatch, but the threshold and decision rules are not yet defined.
- Use a recapture/request-changes outcome if a submitted point needs another field visit; confirm status names and workflow before implementation.

## Selected UI technology direction

Use **TypeScript** for both UI applications.

- **Field-user app:** React Native with Expo for a mobile-first GPS capture experience.
- **Supervisor UI:** Next.js for the assignment and review dashboard.
- The two apps currently use separate local demo data. Their message/reply controls are interaction prototypes only and are not integrated.
- The attendance prototype uses Monday–Friday as the five workdays; confirm whether employees may have different workday schedules before real scheduling is introduced.
- Map provider selection remains open; current map artwork is only a placeholder.

## Proposed roles and workflow

### Supervisor

- Create an assignment with two target coordinates.
- Assign it to field user(s).
- View submitted assignments awaiting review.
- Compare target and captured positions on an aerial map.
- Approve the work or request a recapture/changes.

### Field user

- View assigned work in the prototype.
- Visit each assigned location and capture its GPS position.
- Review the captured points and submit them for supervisor review.
- Revisit a point if the supervisor requests a recapture.

### Proposed application flow

The supervisor's target-coordinate input method, review rules, and error handling are still design decisions.

```mermaid
flowchart TD
    A[Supervisor creates assignment with two target coordinates] --> B[Supervisor assigns work to field user]
    B --> C[Field user opens assigned work]
    C --> D{Location permission available?}
    D -- No --> E[Explain location issue and offer retry or stop]
    E -- Retry --> D
    E -- Stop --> X[Assignment remains incomplete]
    D -- Yes --> F[Capture GPS position for target one]
    F --> G{Position usable?}
    G -- No --> E
    G -- Yes --> H[Capture GPS position for target two]
    H --> I{Position usable?}
    I -- No --> E
    I -- Yes --> J[Field user reviews and submits both captures]
    J --> K[Supervisor opens submitted assignment]
    K --> L[Show targets and captures on aerial map]
    L --> M[Supervisor reviews differences and GPS accuracy]
    M --> N{Supervisor approves?}
    N -- Yes --> O[Mark assignment complete]
    N -- No --> P[Request recapture or changes]
    P --> C
```

## Proposed project structure

The two UI app directories below are in place. The shared packages and service/configuration entries remain candidates for a future integration phase, not part of the current frontend-only scope.

| Candidate path | Proposed responsibility |
|---|---|
| `README.md` | Explain the product, roles, current development status, and link to this plan. |
| `PROJECT_PLAN.md` | Record confirmed requirements, decisions, open questions, and development phases. |
| `apps/field-user/` | Mobile field-user experience: assigned work, GPS capture, and submission. |
| `apps/supervisor/` | Supervisor web experience: assignment creation, assignment, and review. |
| `packages/domain/` | Shared TypeScript types and validation for assignments, target coordinates, captures, and review decisions. |
| `packages/location/` | Device-location adapter, permission handling, and GPS accuracy metadata for the field app. |
| `packages/map/` | Map and aerial imagery integration isolated from provider-specific details where practical. |
| `services/api/` or managed backend configuration | Persist assignments, captures, and review outcomes; choose custom API versus managed backend during architecture decisions. |
| `tests/` | Unit, integration, and end-to-end tests for assignment, capture, and review workflows. |
| Stack-specific configuration and migrations | Dependencies, build settings, database schema, and deployment configuration after technology choices are made. |

## Development roadmap

The current UI prototypes demonstrate each role separately with local sample data. Cross-device, end-to-end assignment and review will require a separately approved integration phase.

| Phase | Work and deliverable | Exit check |
|---|---|---|
| 1. Build the UI prototype | Create the Expo field UI and Next.js supervisor UI with sample assignments, supervisor GPS setup, employee profile management, five-day attendance tracking, field-user work records, messaging interactions, and local review actions. | Both interfaces run; demo-only interactions remain explicit and no backend, database, authentication, or cross-app sync is added. |
| 2. Walk through the user flows | Review assignment creation, two-point capture, supervisor comparison, approve, and recapture states with representative users. | Confirm labels, ordering, error states, and whether the UI matches the intended work process. |
| 3. Test on target devices | Check location permission, GPS accuracy, layout, and touch behavior on intended phones; refine as needed. | Field flow is understandable and usable on the agreed devices. |
| 4. Select map imagery | Compare provider coverage, licensing, cost, attribution, and field connectivity requirements. | Choose a provider before replacing the illustrative map preview. |
| 5. Plan a later integration phase | Only after a separate scope decision, define persistence, account management, role enforcement, and cross-device assignment/review synchronization. | Backend, database, and authentication remain deferred until explicitly requested. |

## Open decisions

1. What does **ABM** stand for, and who will use the app?
2. Does the current UI match the intended supervisor and field-user workflows?
3. Should target coordinates be selected on a map, entered numerically, imported, or support more than one method?
4. Can an assignment be given to multiple field users? Can it contain only two target points, or may that change later?
5. What distance and GPS accuracy are acceptable, and should any threshold only warn or block submission?
6. Should supervisors approve/reject, request recapture, add comments, or use another review process?
7. Which map provider and aerial imagery source meet organizational constraints? Backend, database, and authentication are deferred in the current phase.
8. What network availability is expected in the field? Is offline capture or later synchronization necessary?
9. How long should assignments and precise location data be retained, and who may access them?
10. Which test devices, accessibility needs, and release process should the pilot target?
11. Should every field employee follow Monday–Friday, or can each employee choose a different five-day schedule?

## Recommended next step

Walk through both UIs with sample data, then refine the assignment and review behavior. Select real map imagery only after coverage, licensing, and device needs are understood.
