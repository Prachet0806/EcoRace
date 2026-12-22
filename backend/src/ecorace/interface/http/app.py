"""FastAPI application factory + module-level app for uvicorn.

Config (env):
  ECORACE_CORS_ORIGINS: comma-separated extra origins (default http://localhost:3000)
  ECORACE_CORS_ALLOW_LAN: allow any private-IPv4 origin on ports 3000/3100
    (default 1; set 0 to disable). Covers phone/LAN testing without
    hand-maintaining IPs.
  SOLVER_TIMEOUT_SECONDS: total sync budget per run (default 30; one seed gets remaining time)
  SOLVER_CP_SAT_PRESOLVE: first attempt presolve (default 1; set 0 for comparison)
  SOLVER_DIAGNOSTICS: bounded CP-SAT progress log (default 0)
  ECORACE_DATA_DIR: override reference-data directory
  LOG_LEVEL: logging level (default INFO)
  SOLVER_CIRCUIT_BREAKER_THRESHOLD: consecutive failures before open (default 5)
  SOLVER_CIRCUIT_BREAKER_COOLDOWN_S: cooldown seconds (default 60)
  RATE_LIMIT_DEFAULT: default rate limit (default 60/minute)
  RATE_LIMIT_HEALTH: health endpoint limit (default 120/minute)
  RATE_LIMIT_CIRCUITS: circuits endpoint limit (default 60/minute)
  RATE_LIMIT_WEEKENDS: season weekends endpoint limit (default 60/minute)
  RATE_LIMIT_RUNS: optimization creation limit (default 10/minute)
  SOLVER_MAX_CONCURRENT: solver slots per process (default 1)
  CLIENT_IP_HEADER: header holding the visitor address, set by a trusted proxy
    (default unset = socket address). Rate limits are counted per address.
  ECORACE_MAX_REQUEST_BYTES: maximum request body size (default 16384)
"""

from __future__ import annotations

import logging
import os
import threading

from ecorace.application.optimization_service import AppError
from ecorace.interface.http.errors import (
    app_error_handler,
    validation_handler,
)
from ecorace.interface.http.logging import request_id_middleware, setup_logging
from ecorace.interface.http.routes import router
from ecorace.optimization.circuit_breaker import CircuitBreaker
from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware


def create_app() -> FastAPI:
    log_level = os.environ.get("LOG_LEVEL", "INFO")
    setup_logging(log_level)

    app = FastAPI(title="EcoRace Planner", version="0.1.0")

    origins = [
        o.strip()
        for o in os.environ.get("ECORACE_CORS_ORIGINS", "http://localhost:3000").split(
            ","
        )
        if o.strip()
    ]
    allow_lan = os.environ.get("ECORACE_CORS_ALLOW_LAN", "1") != "0"
    logging.getLogger("ecorace").info("CORS origins: %s", ",".join(origins))
    app.middleware("http")(request_id_middleware)
    # Added last so it is outermost: browsers can only read 413, 429 and 500
    # replies that also carry the CORS header.
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        # Any RFC1918 origin on the dev ports.
        allow_origin_regex=(
            r"http://(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+):(3000|3100)"
            if allow_lan
            else ""
        ),
        allow_methods=["GET", "POST"],
        allow_headers=["content-type", "x-request-id"],
        expose_headers=["x-request-id", "retry-after"],
    )

    cb_threshold = int(os.environ.get("SOLVER_CIRCUIT_BREAKER_THRESHOLD", "5"))
    cb_cooldown = int(os.environ.get("SOLVER_CIRCUIT_BREAKER_COOLDOWN_S", "60"))
    app.state.circuit_breaker = CircuitBreaker(
        failure_threshold=cb_threshold, cooldown_s=cb_cooldown
    )

    app.state.solver_budget_s = float(os.environ.get("SOLVER_TIMEOUT_SECONDS", "30"))
    app.state.solver_first_attempt_presolve = os.environ.get(
        "SOLVER_CP_SAT_PRESOLVE", "1"
    ) == "1"
    app.state.solver_diagnostics_enabled = os.environ.get(
        "SOLVER_DIAGNOSTICS", "0"
    ) == "1"
    app.state.solver_slots = threading.BoundedSemaphore(
        max(1, int(os.environ.get("SOLVER_MAX_CONCURRENT", "1")))
    )

    app.add_exception_handler(AppError, app_error_handler)
    app.add_exception_handler(RequestValidationError, validation_handler)

    app.include_router(router)

    # Root-level health probe — no prefix so orchestrators/LB hit GET /health
    from ecorace.interface.http import routes as _routes
    app.add_api_route("/health", _routes.health, methods=["GET"], include_in_schema=False)

    return app


app = create_app()
