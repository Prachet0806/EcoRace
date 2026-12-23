"use client";

import { MAX_RACES, MIN_RACES, selectionError } from "@/lib/scenario-store";
import { StatusBadge } from "@/features/shared/StatusBadge";

// Selection progress. The gating copy comes from selectionError; the run bar
// announces it to screen readers, so it is plain text here.
export function SelectionStatus({ selectedCount }: { selectedCount: number }) {
  const err = selectionError(selectedCount);
  const tooMany = selectedCount > MAX_RACES;
  const pct = Math.min(100, Math.round((selectedCount / MIN_RACES) * 100));

  const [label, tone] = tooMany
    ? (["Too many circuits", "error"] as const)
    : err === null
      ? (["Ready to optimize", "ready"] as const)
      : selectedCount === 0
        ? (["Not started", "info"] as const)
        : (["In progress", "warn"] as const);
  const barColor = err === null ? "bg-pass" : tooMany || pct < 50 ? "bg-rosso" : "bg-giallo";

  return (
    <section aria-label="Selection status" className="rounded-xl border border-hairline bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-tel text-xs font-semibold text-mute">Circuit selection</span>
          <p className="font-tel text-sm mt-1">
            <span className="text-3xl font-medium tabular-nums">{selectedCount}</span>
            <span className="text-mute"> / {MIN_RACES}–{MAX_RACES}</span>
          </p>
        </div>
        <StatusBadge tone={tone}>{label}</StatusBadge>
      </div>

      <div
        className="mt-3 h-2 overflow-hidden rounded bg-lift"
        role="progressbar"
        aria-valuenow={Math.min(selectedCount, MIN_RACES)}
        aria-valuemin={0}
        aria-valuemax={MIN_RACES}
        aria-valuetext={`${selectedCount} circuits selected, ${MIN_RACES} to ${MAX_RACES} needed`}
        aria-label="Circuits selected"
      >
        <div
          className={`h-full transition-[width,background-color] duration-300 ease-out ${barColor}`}
          style={{ width: `${pct}%` }}
        />
      </div>

      <p className={`mt-3 font-tel text-xs ${err === null ? "font-medium text-pass" : tooMany ? "font-medium text-rosso-ink" : "text-mute"}`}>
        {err ?? `Your calendar will have ${selectedCount} races.`}
      </p>
    </section>
  );
}
