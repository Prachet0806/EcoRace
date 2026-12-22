# Optimizer

Finds the calendar with the shortest total great-circle distance that follows
every hard rule.

## Hard rules

| ID | Rule |
|---|---|
| I1 | A race weekend is Friday to Sunday. Its ID is the Friday date. |
| I2 | At most one race per weekend. |
| I3 | 20–24 races. |
| I4 | The season runs from the first Friday on or after 1 March to the first weekend whose Sunday is on or after 1 December. That is 40 weekends for every supported year (2020–2030). |
| I5 | Each circuit is used once. |
| I6 | The number of selected circuits equals the race count. |
| I7 | At most `max_consecutive` races in a row (2–4, default 3). |
| I8 | A full run is followed by a free weekend. This follows from I7. |
| I9 | A circuit is only placed on a weekend its weather policy allows. |
| Summer break | No races in the chosen weekend range (optional). |
| Monthly minimum | Every month of the season not touched by the summer break has at least one race. |
| Finale pin | The last weekend must have a race (optional, API only). In most years the monthly minimum already forces this, because December has one weekend. |

## CP-SAT model

For circuits `C`, weekends `W` and distance `d`:

- `x[c,w]` is 1 when circuit `c` races on weekend `w`. It exists only for pairs
  that weather and the summer break allow.
- Each circuit has exactly one `x`, each weekend at most one.
- One yes/no arc per ordered circuit pair, plus a zero-cost depot, joined by
  `AddCircuit`, so the arcs form one route through all circuits.
- `t[c] = Σ w·x[c,w]`, and using arc `(a,b)` forces `t[b] ≥ t[a] + 1`, so route
  order and calendar order agree.
- Streak, monthly minimum and finale pin are sums over the races in a window.
- Objective: minimize `Σ d(a,b)·arc(a,b)`, in whole metres.

`linearization_level = 2` matters: without it the official 24-race set took about
18s to prove instead of about 1s.

## How a run works

1. Check the scenario and build the distance matrix.
2. Build the **baseline**: circuits in input order, each on its earliest allowed
   weekend. It counts as a comparison only if it passes every rule.
3. Run the **heuristic**: nearest-neighbour and 2-opt tours, plus variants that
   keep regions together. It gives CP-SAT a starting point and is the fallback.
4. Run **CP-SAT** with the remaining time. The run ends as soon as CP-SAT proves
   its answer or proves that no calendar exists.
5. Keep only calendars that pass `SolutionValidator`, then take the shortest.
   Fewer region re-entries, fewer legs of 5,000 km or more, and a shorter longest
   leg only break ties.

| Status | Meaning |
|---|---|
| `feasible_optimal` | Proven shortest |
| `feasible_timeout` | Valid, but time ran out before a proof |
| `feasible` | Valid, from the heuristic or baseline; not proven |

One worker and a fixed seed keep runs repeatable. A run that hits its time limit
can still differ between machines.

## Measurements

Local machine, one worker. They do not predict hosted timing.

- 159 random scenarios with 20–24 races and mixed rules: about 1s median. All but
  one were proven optimal or infeasible within 20s, and that one still beat the
  heuristic.
- 77 random 24-race sets (2026, streak 3, August break): CP-SAT proved the
  shortest route in all of them. The heuristic alone matched it in 40 and was at
  most 3.31% longer.

Two earlier approaches were dropped, so do not reintroduce them without new
measurements:

- A sequence model with element lookups. Its lower bound was so weak that it used
  the full 45s and only returned the heuristic's route.
- Accepting routes up to 2% longer to avoid region re-entries. It returned a
  longer route in 14 of 79 sets.

Compare the heuristic and CP-SAT after changing either:

```sh
python backend/tests/bench_quality.py --budget 9
python backend/tests/bench_quality.py --probe-seeds 50
```

## Diagnosing slow or unproven runs

Look at `provenance.attempts` in the response first. `solver.origin = heuristic`
does not mean CP-SAT found that route.

| What you see | Look at |
|---|---|
| Large `model_build_ms` | Model construction |
| Large `presearch_ms`, no search | Compare with presolve off |
| Search starts, no first solution | Whether the hint was accepted (progress log) |
| Solutions but no proof | More time, or a scenario that is hard to prove |

`provenance.timing_ms` splits the time by stage. `total_runtime_ms` covers the
service only; the access log's `duration_ms` covers the HTTP route.

`SOLVER_DIAGNOSTICS=1` writes CP-SAT progress to the service log, at most 64,000
characters per attempt. Find it with the attempt's `trace_id`. `presearch_ms` and
`presolve_estimate_ms` are read from that log's markers; `null` means the marker
was not seen. Leave it off for normal traffic.

### Comparing presolve on the hosted service

Keep the request, plan, region, `SOLVER_TIMEOUT_SECONDS` and
`SOLVER_MAX_CONCURRENT=1` the same.

1. Deploy with `SOLVER_CP_SAT_PRESOLVE=1` and `SOLVER_DIAGNOSTICS=1`, then run:

   ```powershell
   python backend/tests/bench_hosted_presolve.py run --base-url https://YOUR-API.onrender.com --payload .\backend\tests\fixtures\hosted-24-request.json --label presolve-on --repeat 3
   ```

2. Set `SOLVER_CP_SAT_PRESOLVE=0`, redeploy, and repeat with
   `--label presolve-off`.
3. Compare the two summaries:

   ```powershell
   python backend/tests/bench_hosted_presolve.py compare .\benchmark-results\presolve-on-...\summary.json .\benchmark-results\presolve-off-...\summary.json
   ```

The script wakes the service first and refuses to compare different requests or
data versions. Watch Render's memory graph as well; the script does not measure
it. One faster run on a shared CPU proves nothing.
