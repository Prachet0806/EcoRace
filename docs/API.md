# API

Base path `/api/v1`. The service is stateless: a run returns its full result once
and nothing can be fetched later.

| Method and path | Returns |
|---|---|
| `GET /health` (also at the root) | Status, data versions, circuit breaker state, memory |
| `GET /circuits` | All circuits, sorted, with `count` and `dataset_version` |
| `GET /seasons/{year}/weekends` | The planning weekends for 2020–2030 |
| `POST /optimization/runs` | A complete optimization result |

## Request

```json
{
  "race_count": 20,
  "circuit_ids": ["bahrain", "suzuka", "monaco"],
  "season_year": 2026,
  "max_consecutive": 3,
  "summer_break_start": 22,
  "summer_break_end": 24,
  "pin_end_to_dec_week1": false,
  "seed": 0,
  "budget_s": 30
}
```

Only `race_count` and `circuit_ids` are required. The list above is shortened: a
valid request has exactly `race_count` different known IDs. Break values are
0-based weekend positions, both or neither. `budget_s` cannot exceed the server's
`SOLVER_TIMEOUT_SECONDS`. Unknown fields are rejected, never ignored.

## Response

| Field | Content |
|---|---|
| `run_id`, `scenario_id` | Random IDs, for tracing only |
| `status` | `feasible_optimal`, `feasible_timeout` or `feasible`; see [OPTIMIZER.md](OPTIMIZER.md#how-a-run-works) |
| `calendar` | `races` in order, race-free weekends in `breaks`, counts, `max_streak` |
| `segments` | Travel legs with `distance_km` |
| `metrics` | Total distance, travel measures, baseline distance and status, `saving_km` |
| `constraints` | Each rule with `satisfied` and any `violations` |
| `solver` | Name, version, seed, runtime, `optimality_proven`, `origin` |
| `provenance` | Scenario, data versions and hashes, attempts, timings |

`saving_km` is `null` unless the baseline follows every rule too. `breaks` lists
every race-free weekend, not the summer break.

## Errors

```json
{
  "error": {
    "code": "SCENARIO_INFEASIBLE",
    "message": "No feasible calendar satisfies the configured constraints.",
    "details": [],
    "request_id": "8ea0a4860ab8",
    "timestamp": 1787000000.0
  }
}
```

| HTTP | Codes |
|---|---|
| 413 | `PAYLOAD_TOO_LARGE` |
| 422, bad request | `INVALID_REQUEST`, `INVALID_RACE_COUNT`, `INSUFFICIENT_CIRCUITS`, `EXCESS_CIRCUITS`, `DUPLICATE_CIRCUIT`, `UNKNOWN_CIRCUIT_ID`, `INVALID_STREAK_LIMIT`, `INVALID_SUMMER_BREAK`, `INVALID_HORIZON` |
| 422, no calendar fits | `SCENARIO_INFEASIBLE` |
| 429 | `RATE_LIMITED`, with `Retry-After` |
| 500 | `SOLVER_FAILURE`, `INTERNAL_ERROR` |
| 503 | `SOLVER_OVERLOADED`, with `Retry-After`: the solver slot is busy or the circuit breaker is open |
| 504 | `SOLVER_TIMEOUT`: time ran out with no calendar at all |

Send `X-Request-ID` to set the request ID; it is returned in the header and in
errors. It is not an idempotency key: sending a request twice runs it twice.
