# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A Google-Calendar-style job dispatch scheduler for air-conditioning service technicians. Dispatchers create/assign jobs on a calendar, manage a technician roster (color-coded), drag-and-drop to reschedule, and set up recurring jobs. Planned (see `docs/`): map-based route optimization and multi-technician auto-dispatch.

## Commands

Run from the repo root (pnpm 10 / Node 20+, managed via Corepack).

```bash
pnpm install            # install all workspaces
pnpm dev                # run web + api together (parallel)
pnpm web                # frontend only — Vite on :5173
pnpm api                # backend only — Nest watch mode on :3000
pnpm build              # build both apps
pnpm lint               # eslint across the workspace
pnpm format             # prettier --write
pnpm format:check       # prettier --check
```

Per-app scripts run via filters, e.g. `pnpm --filter api build`, `pnpm --filter web build` (the web build is `tsc -b && vite build`, so it typechecks).

**Tests:** none are configured yet — there is no test runner or test files. Don't claim tests pass; if you add tests, also wire up the runner.

## Architecture

pnpm monorepo. `apps/web` (React) and `apps/api` (NestJS) are independent; `packages/` is reserved for future shared code but currently empty. There is **no shared types package** — frontend types in `apps/web/src/types.ts` mirror backend DTOs/entities by hand, so changes to one side must be reflected manually on the other.

**Backend** (`apps/api/src`, NestJS + TypeORM + better-sqlite3):
- `main.ts` — global prefix `/api`, CORS enabled, global `ValidationPipe` with `whitelist` + `forbidNonWhitelisted` (unknown body fields are rejected). `PORT` env overrides 3000.
- `app.module.ts` — TypeORM with `synchronize: true` (dev convenience, no migrations; disable for prod). DB file is `process.env.DB_PATH ?? data/app.db`.
- Feature modules `workers/` and `events/`, each with `*.controller.ts` (REST), `*.service.ts` (logic), `*.entity.ts` (TypeORM), and `dto/` (class-validator). `seed/seed.service.ts` populates sample data on boot.

**Frontend** (`apps/web/src`, React 18 + Vite + FullCalendar):
- `App.tsx` is the main container — owns TanStack React Query setup and all CRUD mutations. `components/` holds `SchedulerCalendar`, `WorkerSidebar`, `EventDialog`, `WorkerDialog`. `api/client.ts` is a thin fetch wrapper over `/api/*`. `lib/recurrence.ts` and `lib/datetime.ts` hold RRule/date helpers.
- Vite dev-proxies `/api` → `http://localhost:3000` (override with `VITE_API_PROXY_TARGET`). In Docker, nginx does the same proxying.

### Recurring events — the key cross-cutting concept

Recurring jobs are stored as a single **master** `CalendarEvent` row with an RRULE string in `recurrenceRule`. The server never stores individual occurrences:

- `EventsService.findInRange` (`events/events.service.ts`) queries one-off events plus recurring masters overlapping the window, then `expand()`s each master into virtual `EventOccurrence`s via the `rrule` library.
- Each expanded occurrence gets a **synthetic id** `` `${masterId}::${occurrenceStartISO}` `` and an `isRecurring: true` flag. `masterId` points back at the stored row.
- Therefore, **to mutate a recurring occurrence you must split the synthetic id and operate on the `masterId`** — there is no DB row for the occurrence itself. On the calendar, recurring occurrences are read-only (the whole series is edited via the dialog). A malformed RRULE falls back to treating the master as a single event.

The query range (`start`/`end`) is driven by the calendar's visible window via `onRangeChange`; React Query keys include the range so changing views refetches.

## Conventions

- Prettier: double quotes, semicolons, trailing commas (all), width 80, 2-space. ESLint 9 flat config (`eslint.config.mjs`) with TS + React-hooks rules; run `pnpm lint` before finishing.
- TypeScript is strict (`tsconfig.base.json`: strict, `noUnusedLocals`/`noUnusedParams`). Both apps extend the base config.
- Workers carry a hex `color`; jobs inherit their assigned worker's color. Unassigned jobs use a sentinel key in the sidebar. `EventStatus` is `scheduled | in_progress | done | cancelled`.

## Deployment

`docker-compose.yml` runs two containers (`api` node, `web` nginx serving the built dist) with an `api-data` volume persisting the SQLite file. SQLite is the default store; the README notes switching to PostgreSQL by changing the TypeORM config.
