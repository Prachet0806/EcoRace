# Architecture

One FastAPI service and one Next.js app. The backend is a modular monolith whose
optimization core runs as a plain Python library:

```python
result = optimize(problem)
```

## Backend

```text
interface/http   routes, request schemas, error envelope, limits
      ↓
application      runs one optimization and builds the response
      ↓
optimization     heuristic, CP-SAT model, route selection, validator
      ↓
domain           circuits, weekends, calendars, weather rule

analytics        distance and baseline helpers
infrastructure   loads the JSON files in data/
```

Rules:

- `domain/` never imports FastAPI, Starlette or OR-Tools. A test enforces this.
- Routes hold no optimization logic; `optimization/` knows nothing about HTTP.
- `SolutionValidator` checks every calendar independently of the solver that made
  it. A solver reporting success is not enough.
- The service keeps no results and has no database. The rate limiter, solver slot
  and circuit breaker live in process memory, so it must run as one process.

## Frontend

```text
app/                  builder at /, results at /results/[runId]
features/builder      track panes, calendar rules, optimize command
features/results      map, timeline, metrics, comparison, exports, PDF report
features/geography    regions, official venue set, preview map
components/           layout, map and shared UI parts
lib/                  API client, scenario store, session results, types
```

The old `/ecorace` routes redirect to these.

Rules:

- `lib/api-client.ts` is the only place that calls the API with `fetch()`.
- `selectedTrackIds` is the only record of the selection. Both panes derive from
  it and the circuit list; never store two lists.
- Everything on the results page comes from the run payload. Nothing is
  recomputed as if the solver had said it.
- Keyboard use, visible focus, labels and live status messages must keep working.

## Less work for the server

The hosted API solves one run at a time, so the frontend avoids needless runs:

- **Official result.** `lib/official-run.json` is solved in advance and shipped
  with the app. A backend test fails when it no longer matches the data or the
  solver; `python backend/tests/build_official_run.py` rebuilds it.
- **Reuse.** The same scenario is not sent twice from one tab if its saved result
  is proven optimal and uses the current circuit data. Circuit order counts,
  because the baseline follows it.
- **Scenario links.** `/?circuits=a.b.c&season=2026&streak=3&break=22-24` fills
  the builder but never starts a run. Break values are 0-based weekend positions,
  or `none`. Links are checked like any other input, and replacing an existing
  draft needs a click.

## Decisions

Code comments refer to these by ID.

| ID | Decision | Why |
|---|---|---|
| ADR-FE-001 | Next.js App Router; interactive parts are client components | File-based routes, no solver logic in the frontend |
| ADR-FE-002 | The browser calls FastAPI directly through one typed client, with a CORS allowlist | No proxy to run |
| ADR-FE-003 | Zustand with `persist` for the scenario draft | One source of truth that survives reload and back navigation |
| ADR-FE-004 | MapLibre with CARTO tiles, client only | No map token; map and timeline sync through `race_id` and `segment_id` |
| ADR-FE-005 | Tailwind CSS 4 | Shared tokens and accessible primitives |
| ADR-FE-006 | "Rosso Telemetry" dark theme | See below |
| ADR-FE-007 | Official 2026 mode is an editable venue preset | See below |

**ADR-FE-006, theme.** Colours are CSS variables in `globals.css`; components do
not hardcode palettes. No Ferrari name, logo or horse imagery. A light theme is
only sketched there as comments. Shipping it needs a contrast check, a saved
`data-theme` switch and a light basemap.

**ADR-FE-007, official mode.** It loads the 24 circuits marked
`f1_current_2026`, in 2026 race order. Adding or removing a circuit turns it into
a custom calendar. It never starts a run by itself. The baseline follows input
order, so in this mode the baseline is the official order. The results map shows
only the optimized route, because the API returns no baseline geometry.
