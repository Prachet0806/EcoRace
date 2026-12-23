# Deploy

Two separate deployments: the API on Render (or any container host) and the
frontend on Vercel (or any Node host).

```text
Browser ──► Vercel (Next.js pages)
   │
   └──────► Render (FastAPI, one instance) ──► complete result JSON
   ▲                                                     │
   └────────────── kept in sessionStorage ◄──────────────┘
```

## Before every deploy

```sh
python -m pytest backend/tests/ -q
cd frontend && npm test && npm run typecheck && npm run build && npx playwright test
```

## API

`render.yaml` is the Render blueprint. Set `ECORACE_CORS_ORIGINS` in the
dashboard once the frontend URL exists. On another host:

```sh
docker build -f backend/Dockerfile -t ecorace-api .
docker run -p 8000:8000 -e ECORACE_CORS_ORIGINS=https://<your-frontend-host> ecorace-api
```

- **Run one instance with one worker.** Rate limits, the solver slot and the
  circuit breaker are in process memory. Scaling out needs shared storage first.
  A restart resets them.
- **No disk or database.** `data/` is baked into the image, so do not mount over
  `/app/data`. To change circuits or weather, edit `data/`, run
  `python backend/tests/build_official_run.py`, rebuild and redeploy both parts.
- **Size it by measuring.** The blueprint uses the Free plan. Memory for a
  24-race run has not been measured there.
- **Cold starts.** A sleeping Render service typically needs 5–15 seconds for the
  first request.

## Frontend

1. Import `frontend/` as the project root.
2. Set `NEXT_PUBLIC_ECORACE_API_URL=https://<your-api-host>`. It is baked in at
   build time, so rebuild after changing it.
3. Build with `npm run build`.

## Settings

| Variable | Default | Notes |
|---|---|---|
| `SOLVER_TIMEOUT_SECONDS` | `30` | Longest a run may take; a proven result returns sooner. Stay below the platform's request timeout. |
| `SOLVER_MAX_CONCURRENT` | `1` | Runs at the same time |
| `SOLVER_CIRCUIT_BREAKER_THRESHOLD` | `5` | Solver failures in a row before requests get 503 |
| `SOLVER_CIRCUIT_BREAKER_COOLDOWN_S` | `60` | Wait before trying again |
| `SOLVER_CP_SAT_PRESOLVE` | `1` | `0` only for [comparisons](OPTIMIZER.md#comparing-presolve-on-the-hosted-service) |
| `SOLVER_DIAGNOSTICS` | `0` | `1` logs CP-SAT progress |
| `ECORACE_CORS_ORIGINS` | `http://localhost:3000` | Comma-separated; must include the frontend |
| `ECORACE_CORS_ALLOW_LAN` | `1` | Allows private-network origins on ports 3000 and 3100. Use `0` in production. |
| `CLIENT_IP_HEADER` | unset | Header holding the visitor address for rate limits. Render: `cf-connecting-ip`. Set it only behind a proxy that overwrites it; unset, the socket address counts. |
| `RATE_LIMIT_RUNS` | `10/minute` | Per client address |
| `RATE_LIMIT_HEALTH` | `120/minute` | |
| `RATE_LIMIT_CIRCUITS`, `RATE_LIMIT_WEEKENDS`, `RATE_LIMIT_DEFAULT` | `60/minute` | |
| `ECORACE_MAX_REQUEST_BYTES` | `16384` | |
| `ECORACE_DATA_DIR` | baked `data/` | Only for custom data |
| `LOG_LEVEL` | `INFO` | |
| `NEXT_PUBLIC_ECORACE_API_URL` | `http://localhost:8000` | Frontend, build time |

## Smoke test

```sh
API=https://<your-api-host>

curl -fsS "$API/api/v1/health" | jq -e '.status == "ok"'
curl -fsS "$API/api/v1/seasons/2026/weekends" | jq -e '.count == 40'

IDS=$(curl -fsS "$API/api/v1/circuits" | jq -c '[.circuits[:20][].id]')
curl -fsS -X POST "$API/api/v1/optimization/runs" \
  -H 'content-type: application/json' \
  -d "{\"race_count\":20,\"circuit_ids\":$IDS,\"budget_s\":9}" \
  | jq -e '.status | test("feasible")'

# A bad request must return a readable error (no -f: curl should print the 422 body)
curl -sS -X POST "$API/api/v1/optimization/runs" \
  -H 'content-type: application/json' -d '{"race_count":22,"circuit_ids":[]}' \
  | jq -e '.error.code == "INVALID_REQUEST"'
```

## Where results live

Results exist only in the browser tab's session storage. The server keeps none,
and results from older database-backed versions are not available.

| Action | Result |
|---|---|
| Refresh, go back to the builder, or open another result in the same tab | Still there |
| Backend restarts or is down | Still there; new runs show an error |
| Open the result link in a new tab | May be missing, except the official result shipped with the app |
| Close the tab | Gone |

Session storage is not a backup. Download the result JSON to keep it.
