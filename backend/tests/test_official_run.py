"""The solved result shipped with the frontend must match today's data and solver."""

import json

from ecorace.application.optimization_service import run_optimization
from ecorace.domain.calendar.calendar import Calendar
from ecorace.domain.calendar.scenario import Scenario
from ecorace.infrastructure import data_loader
from ecorace.optimization.validator import SolutionValidator

from .build_official_run import OUT, file_hash


def test_shipped_official_run_is_current():
    shipped = json.loads(OUT.read_text(encoding="utf-8"))
    provenance = shipped["provenance"]
    request = provenance["scenario"]
    stale = "run python backend/tests/build_official_run.py"
    assert provenance["circuits_sha256"] == file_hash("circuits.json"), stale
    assert provenance["weather_sha256"] == file_hash("weather/weather-v1.json"), stale

    fresh = run_optimization(total_budget_s=60.0, **request)
    assert fresh["status"] == shipped["status"] == "feasible_optimal"
    assert abs(fresh["metrics"]["total_distance_km"] - shipped["metrics"]["total_distance_km"]) < 0.1, stale
    assert fresh["data_version"] == shipped["data_version"], stale

    weekends = data_loader.season(request["season_year"])
    calendar = Calendar(
        weekends=weekends,
        assignment={r["weekend_id"]: r["circuit_id"] for r in shipped["calendar"]["races"]},
    )
    scenario = Scenario(**{**request, "circuit_ids": tuple(request["circuit_ids"])})
    assert SolutionValidator.validate(calendar, scenario, weekends, data_loader.weather_policy()) == ()
