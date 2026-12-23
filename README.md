# EcoRace Planner

*EcoRace*

**Live demo:** [eco-race-two.vercel.app](https://eco-race-two.vercel.app)

An F1 calendar optimizer that **checks its own answers**. It selects 20–24 races from 42 real venues to minimize approximate travel distance under hard scheduling and synthetic weather-policy constraints, then validates and labels each result.

```mermaid
flowchart LR
  I[Venues and constraints] --> O[Optimize]
  O --> V[Independent validator]
  V --> L[Honest result label]
  B[Baseline calendar] --> VB[Validate baseline]
  VB --> S[Savings only if valid]
  L --> S
```

**What's different**

- **No unchecked results.** Every `feasible` calendar is independently re-verified. A timeout incumbent is `feasible_timeout`, never presented as optimal.
- **Savings are earned.** A baseline that breaks hard rules is a reference, with no savings claim.
- **The solver is replaceable.** `result = optimize(problem)` runs as a standalone library; architecture gates keep HTTP and solver dependencies out of the domain layer. *Tradeoff: more adapter code.*

**Evidence:** 10 backend test modules cover solver and application behavior; the repository also includes benchmark harnesses; CI runs pytest, frontend tests, Playwright, and a Docker smoke check.

**Not claimed:** An authoritative calendar, emissions estimates (distance is great-circle), or real weather (the policy is a synthetic fixture).

## How it works

```text
Select tracks → Configure calendar → Optimize → Inspect result
```

1. **Builder** (`/`): two-pane track selector, 20–24 circuits (one race each), fixed 2026 season.
2. **Optimizer** (FastAPI): a heuristic plus an exact CP-SAT model minimizing total travel
   distance subject to one-race-per-weekend, max 3 consecutive races + break,
   synthetic weather-policy feasibility, and circuit uniqueness.
3. **Results** (`/results/{run_id}`): timeline, MapLibre route, metrics,
   baseline comparison, travel legs, constraint diagnostics.

## Repo map

```text
backend/src/ecorace/   FastAPI service and the standalone optimizer
backend/tests/         pytest suite and benchmark scripts
frontend/src/          Next.js, Tailwind, zustand and MapLibre app
data/                  42 circuits, weather policy, dataset version
docs/                  the guides listed below
```

## Core architectural principle

> The optimization core runs as a standalone Python library — no HTTP server,
> database, frontend, or external service required.

```python
result = optimize(problem)
```

Storage, HTTP, weather providers, and solver implementations are adapters
around the domain + optimization core. A test keeps FastAPI and OR-Tools
out of the domain layer.

## Quick start

See **[QUICKSTART.md](QUICKSTART.md)** — backend + frontend up in ~5 minutes.

## Key contracts

- Exactly `race_count` circuits (20–24), each used once, at most one race per weekend.
- 40 planning weekends, from the first Friday in March to the weekend covering 1 December.
- At most 2–4 races in a row (default 3), an optional summer break, and at least
  one race in every month the break does not touch.
- Every returned calendar passes an independent validator. The shortest valid
  route wins, and it is called optimal only when proven.
- The API is stateless. Results live in the browser tab; download the JSON to keep one.
- A scenario link carries the setup, not the result. A proven result is reused
  instead of being solved again in the same tab.

## Documentation

| Guide | Read it for |
|---|---|
| [QUICKSTART.md](QUICKSTART.md) | Running it locally, troubleshooting |
| [Product](docs/PRODUCT.md) | Goals, limits, roadmap |
| [Architecture](docs/ARCHITECTURE.md) | Code layout, rules, design decisions |
| [Optimizer](docs/OPTIMIZER.md) | Rules, solver model, measurements, diagnosis |
| [API](docs/API.md) | Endpoints, request, response, error codes |
| [Deploy](docs/DEPLOY.md) | Hosting, settings, smoke test |

## Version pins

Python 3.12.10 · Node 22 · Next 16.5.3 · FastAPI 0.128.2 · OR-Tools 9.15.6755 ·
zustand 5.0.15 · maplibre-gl 6.10.0. Source of truth: `pyproject.toml` and `frontend/package-lock.json`.
