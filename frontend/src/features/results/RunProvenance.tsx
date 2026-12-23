"use client";

import { officialRun } from "@/lib/official-run";
import type { RunPayload } from "@/lib/types";

// Run provenance: reproducibility surfaced as product copy. Every field
// comes from the stored run payload — never reconstructed or invented.
// Results are session-only: the backend does not retain run history.
export function RunProvenance({ run }: { run: RunPayload }) {
  const rows: Array<[string, string]> = [
    ["Run ID", run.run_id],
    ["Data version", run.data_version],
    ["Weather policy", run.provenance ? `${run.provenance.weather_version}${run.provenance.weather_synthetic ? " (synthetic demo)" : ""}` : "not recorded"],
    ["Weather SHA-256", run.provenance?.weather_sha256 ?? "not recorded"],
    ["Circuit SHA-256", run.provenance?.circuits_sha256 ?? "not recorded"],
    ["Requested budget", run.provenance ? `${run.provenance.requested_budget_s}s` : "not recorded"],
    ["Seed schedule", run.provenance?.seed_schedule.join(", ") ?? "not recorded"],
    ["Executed seeds", run.provenance?.attempts.map((a) => a.seed).join(", ") ?? "not recorded"],
    ["Total execution time", run.provenance ? `${(run.provenance.total_runtime_ms / 1000).toFixed(1)}s` : "not recorded"],
    ["Solver", `${run.solver.name} ${run.solver.version}`.trim()],
    ["Seed", String(run.solver.seed)],
    ["Execution time", `${(run.solver.runtime_ms / 1000).toFixed(1)}s`],
    ["Solution source", run.solver.origin],
    ["Optimality", run.solver.optimality_proven ? "proven optimal" : "best found (not proven)"],
    ["Stored in", run.run_id === officialRun.run_id ? "the app (solved in advance)" : "browser session (this tab only)"],
  ];
  return (
    <section aria-label="Run information" className="rounded-xl border border-hairline bg-card p-4">
      <details>
        <summary className="cursor-pointer">
          <h2 className="inline font-display text-[16px] font-medium">Technical details</h2>
          <span className="ml-2 text-sm text-mute">Run ID, data versions and solver settings</span>
        </summary>
        <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1 font-tel text-sm sm:grid-cols-2">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-2 border-b border-hairline py-1">
              <dt className="text-mute">{k}</dt>
              <dd className="truncate text-right">{v}</dd>
            </div>
          ))}
        </dl>
      </details>
    </section>
  );
}
