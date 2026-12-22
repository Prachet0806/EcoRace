# Quick Start — EcoRace Planner

Get the API + builder running locally in ~5 minutes.

## 1. Prerequisites

- **Python 3.12.10** (`python --version`)
- **Node 22** (`node --version`), npm 11
- Ports free: **8000** (API), **3000** (web)

## 2. Backend (FastAPI)

```powershell
# From the repo root. Install (once)
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -e ".[test]"

# Run tests (once, about a minute, includes solver runs)
python -m pytest backend/tests/ -q

# Serve (from repo root; PYTHONPATH picks up backend/src)
$env:PYTHONPATH = 'backend/src'
python -m uvicorn ecorace.interface.http.app:app --port 8000
```

Verify:

```powershell
Invoke-RestMethod http://localhost:8000/api/v1/health
(Invoke-RestMethod http://localhost:8000/api/v1/circuits).count   # 42
```

Optional env (defaults shown; full list in [DEPLOY.md](docs/DEPLOY.md#settings)):

```powershell
$env:SOLVER_TIMEOUT_SECONDS = '30'        # longest a run may take
$env:ECORACE_CORS_ORIGINS = 'http://localhost:3000'
```

## 3. Frontend (Next.js)

New terminal (leave the API running):

```powershell
cd frontend

npm install        # once
npm test           # vitest unit tests
npm run dev        # http://localhost:3000/
```

Point the web app at your API (defaults to `http://localhost:8000`):

```powershell
Copy-Item .env.local.example .env.local   # edit URL if your API differs
```

Production build check: `npm run typecheck`, then `npm run build`.

## 4. First optimization (end to end)

**UI:** open http://localhost:3000/ → add 20 tracks → Optimize Calendar
→ results page (most runs take a few seconds).

**API directly** (PowerShell):

```powershell
$ids = (Invoke-RestMethod http://localhost:8000/api/v1/circuits).circuits | Select-Object -First 20 -ExpandProperty id
$body = @{ race_count = 20; circuit_ids = $ids; season_year = 2026; budget_s = 9 } | ConvertTo-Json
$run = Invoke-RestMethod -Method Post -Uri http://localhost:8000/api/v1/optimization/runs -Body $body -ContentType 'application/json'
$run.metrics          # total vs baseline distance
$run.calendar.races | Select-Object -First 3 race_id, weekend_id, circuit_name
```

The POST response contains the complete result. The API has no result lookup or
history endpoint; the browser keeps results in the current tab's session.

A request needs exactly `race_count` different circuit IDs. See
[API.md](docs/API.md) for all fields and error codes.

## 5. Troubleshooting

| Symptom | Fix |
|---|---|
| `ModuleNotFoundError: ecorace` | set `$env:PYTHONPATH='backend/src'` from repo root |
| `UnicodeDecodeError` on circuits | pull latest — loader pins UTF-8; don't edit JSON in ANSI editors |
| Web shows "Could not load circuits" | API not on `:8000`, or set `NEXT_PUBLIC_ECORACE_API_URL` in `.env.local` + restart `npm run dev` |
| Solve feels slow | most runs finish in seconds; hard scenarios may use the whole `SOLVER_TIMEOUT_SECONDS` budget. Lower `budget_s` per request for a faster, possibly longer route |
| Status `feasible_timeout` | a validator-clean calendar was found, but optimality was not proven. A savings figure is shown only when the baseline meets the same constraints |
| A result is missing after closing the browser tab | Results are kept in session storage; download the result JSON to retain it |
| `SOLVER_OVERLOADED` | wait for the `Retry-After` interval; concurrent solves are limited per process |
| Port clash | `Get-NetTCPConnection -LocalPort 8000/3000` → stop the owner process |

## 6. Testing from another device on your LAN (e.g. phone)

The dev servers bind localhost-only settings by default. If you open the
app via your PC's LAN IP, two things must point at that IP instead:

```powershell
# Terminal 1 — API: private-network origins on ports 3000 and 3100 are
# allowed by default; just bind all interfaces
$env:PYTHONPATH = 'backend/src'
python -m uvicorn ecorace.interface.http.app:app --port 8000 --host 0.0.0.0
```

```powershell
# Terminal 2 — web: point the browser at the LAN API, then start
cd frontend
$env:NEXT_PUBLIC_ECORACE_API_URL = 'http://10.2.0.2:8000'
npm run dev
```

Then open `http://10.2.0.2:3000` on the other device. Replace `10.2.0.2`
with your PC's LAN IP if it differs. Symptoms if skipped: `OPTIONS … 400`
in the API log (CORS preflight rejected) and failed `fetch` calls in the
phone browser (its `localhost` is itself, not your PC).

More guides are listed in the [README](README.md#documentation).
