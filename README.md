# AC Service Scheduler — Monorepo

A Google-Calendar-style **job dispatch scheduler** for air-conditioning technicians.
A dispatcher creates AC service jobs, assigns each to a technician, and drags/resizes
them on a calendar. Built as a pnpm-workspace monorepo: a **React + Vite + TypeScript**
frontend (FullCalendar) and a **NestJS + TypeScript** backend (TypeORM + SQLite), with
shared ESLint/Prettier config and Docker Compose for local containerized runs.

## Features

- **Calendar UI** — month / week / day / list views via FullCalendar.
- **Job CRUD** — click a slot to create, click a job to edit; title, customer, address,
  status, notes.
- **Technicians** — manage a roster in the sidebar; each gets a color. Jobs are colored by
  technician and can be filtered by toggling technicians on/off.
- **Drag & drop / resize** — move or resize a job to reschedule (persists via the API).
- **Recurring jobs** — daily / weekly / monthly repeats (e.g. recurring maintenance),
  expanded into occurrences server-side. (MVP edits the whole series, not single
  occurrences.)

> **Note:** Per-technician _resource/timeline columns_ are a paid FullCalendar add-on, so
> the MVP shows all jobs on one calendar and distinguishes technicians by color + the
> sidebar filter.

```
.
├── apps/
│   ├── web/   # React + Vite + TS  (dev: http://localhost:5173)
│   └── api/   # NestJS + TS        (dev: http://localhost:3000/api)
├── packages/  # reserved for shared code (types/utils) — add later
├── eslint.config.mjs / .prettierrc.json   # shared lint + format
├── tsconfig.base.json                     # shared TS compiler options
└── docker-compose.yml
```

## Prerequisites

- **Node 20+** (an `.nvmrc` pins `20`; the repo also runs on Node 22)
- **pnpm** via Corepack: `corepack enable`
- **Docker** (optional, for the container workflow)

## Install

```bash
corepack enable
pnpm install
```

## Develop

Run both apps together (parallel) from the repo root:

```bash
pnpm dev
```

- Web: http://localhost:5173 — the scheduler UI.
- API: http://localhost:3000/api — REST endpoints (`/health`, `/workers`, `/events`).

The web app calls `/api/*`, which Vite proxies to the API in development
(see `apps/web/vite.config.ts`). On first boot the API seeds three sample technicians.

### API endpoints

| Method                | Path                                | Notes                                                                |
| --------------------- | ----------------------------------- | -------------------------------------------------------------------- |
| GET                   | `/api/workers`                      | list technicians                                                     |
| POST / PATCH / DELETE | `/api/workers[/:id]`                | manage technicians                                                   |
| GET                   | `/api/events?start=&end=&workerId=` | jobs overlapping the range; recurring jobs expanded into occurrences |
| POST                  | `/api/events`                       | create a job (optional `recurrenceRule`, e.g. `FREQ=WEEKLY`)         |
| PATCH / DELETE        | `/api/events/:id`                   | update (also used by drag/resize) / delete                           |

Run a single app:

```bash
pnpm web   # frontend only
pnpm api   # backend only (watch mode)
```

## Lint & format

```bash
pnpm lint           # eslint across the workspace
pnpm format         # prettier --write
pnpm format:check   # prettier --check
```

## Build

```bash
pnpm build          # builds both apps (apps/web/dist, apps/api/dist)
```

## Docker

Build and run both services in containers:

```bash
docker compose up --build
```

- Web served by nginx at http://localhost:5173 (container port 80). nginx proxies
  `/api/*` to the `api` service.
- API at http://localhost:3000/api/health.

The API's SQLite file is stored on the `api-data` named volume (`/app/data/app.db`), so
jobs and technicians survive `docker compose restart`.

## Data & persistence

- **Default:** SQLite via TypeORM (`apps/api`, `DB_PATH` env, defaults to
  `apps/api/data/app.db`). `synchronize: true` auto-creates the schema in dev.
- **Production:** switch the `TypeOrmModule.forRoot` datasource in
  `apps/api/src/app.module.ts` to `type: 'postgres'`, add a `db` service to
  `docker-compose.yml`, disable `synchronize`, and use TypeORM migrations.

## Adding shared code

Create a package under `packages/` (e.g. `packages/types`) with its own `package.json`;
the workspace already globs `packages/*`. Reference it from an app via
`"@calendar/types": "workspace:*"`.
