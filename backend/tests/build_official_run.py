"""Re-solve the official 2026 calendar that ships with the frontend.

Run after changing data/, the calendar rules or the solver:
    python backend/tests/build_official_run.py
The scenario and run ID come from the existing file, so its link keeps working.
"""

import json
import sys
from hashlib import sha256
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend" / "src"))

from ecorace.application.optimization_service import run_optimization

OUT = ROOT / "frontend" / "src" / "lib" / "official-run.json"


def file_hash(name: str) -> str:
    # Hash with LF endings, as deployed; a Windows checkout may have CRLF.
    return sha256((ROOT / "data" / name).read_bytes().replace(b"\r\n", b"\n")).hexdigest()


if __name__ == "__main__":
    old = json.loads(OUT.read_text(encoding="utf-8"))
    run = run_optimization(total_budget_s=45.0, **old["provenance"]["scenario"])
    if run["status"] != "feasible_optimal":
        raise SystemExit(f"not proven optimal: {run['status']}")
    run["run_id"] = old["run_id"]
    run["provenance"]["circuits_sha256"] = file_hash("circuits.json")
    run["provenance"]["weather_sha256"] = file_hash("weather/weather-v1.json")
    OUT.write_text(json.dumps(run, indent=1) + "\n", encoding="utf-8", newline="\n")
    print(run["run_id"], run["metrics"]["total_distance_km"])
