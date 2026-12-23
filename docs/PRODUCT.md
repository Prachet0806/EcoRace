# Product: goals, limits and roadmap

EcoRace Planner is a decision-support experiment. A user picks 20–24 circuits,
sets the calendar rules, and gets a calendar that keeps travel distance as short
as the rules allow, with the evidence to judge it. It is not an authoritative F1
calendar.

The flow is always: select → configure → optimize → inspect.

## Not goals

- Team cargo manifests, freight schedules, customs or carrier operations
- Promoter contracts or commercial negotiations
- Personnel fatigue
- Official F1 emissions accounting

## Assumptions and limits

- **Distance** is great-circle (haversine) distance between circuits. It ignores
  roads, airports, freight corridors and carrier schedules.
- **Weather** is a synthetic demo policy, not a forecast or climate record.
  `weather-v1.json` blocks two Monza weekends in March 2026 and allows every
  other pair. A valid calendar is not evidence of suitable weather.
- **Emissions** are not estimated. A shorter distance must not be presented as a
  carbon figure.
- **"Optimal" means optimal for this model.** A proven shortest route can still
  be impractical, for example by returning to a region twice.
- **The official 2026 option is a venue set only.** The API has no official dates
  or order, so the UI must not claim them.
- **Results are reproducible, not permanent.** Each result records its data
  versions, file hashes, scenario and seed. Results live in the browser tab; see
  [DEPLOY.md](DEPLOY.md#where-results-live).

## Roadmap

Shipped beyond the first release: streak limit setting, summer break, monthly
minimum, comparison of runs in one tab, JSON, CSV and PDF export, scenario links,
and a solved official calendar that opens without the API.

Ideas, none of them committed:

| Theme | Ideas |
|---|---|
| Scheduling | Locked races, must-include and must-exclude circuits, minimum turnaround, clearer reasons when no calendar fits |
| Logistics and carbon | Transport modes, emission estimates labelled as estimates, combined distance and carbon objective |
| Saved work | Stored scenarios and runs, loading a downloaded result |
| Decision support | Sensitivity analysis, adjustable weights, keeping close to a historical order |
| Robustness | Disruption, cargo-delay and circuit-loss simulation |

Two rules for new features:

- Decide first whether it defines which calendars are valid (hard rule), ranks
  valid calendars (objective), or only describes a result (metric). Do not turn a
  preference into a hard rule without a product decision.
- Add a database, job queue or second service only when a measured need demands
  it.
