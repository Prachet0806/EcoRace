"use client";

import { MAX_RACES, MIN_RACES, type SummerBreak } from "@/lib/scenario-store";

interface Props {
  disabledReason: string | null;
  selectedCount: number;
  seasonYear: number;
  maxConsecutive: number;
  summerBreak: SummerBreak | null | undefined;
  onOptimize: () => void;
  onShare: () => void;
}

// Scenario summary plus the run bar, which stays at the bottom of the screen
// while the builder scrolls. Both must be direct children of the page's main
// element: the bar can only stick inside its parent.
export function OptimizationCommand({
  disabledReason,
  selectedCount,
  seasonYear,
  maxConsecutive,
  summerBreak,
  onOptimize,
  onShare,
}: Props) {
  const ready = disabledReason === null;

  return (
    <>
      <section aria-label="Scenario summary" className="rounded-xl border border-hairline bg-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline/60 pb-4">
          <h3 className="font-display text-lg font-medium text-ink">Scenario summary</h3>
          <button
            type="button"
            onClick={onShare}
            disabled={!ready}
            className="min-h-10 rounded-lg border border-hairline px-4 py-2 font-tel text-xs text-mute transition-colors hover:bg-lift hover:text-ink disabled:opacity-40"
          >
            Copy scenario link
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-hairline/70 bg-base/50 p-3">
            <span className="font-tel text-xs text-mute block">Circuits</span>
            <span className="font-tel text-xl font-medium text-ink">{selectedCount}</span>
          </div>
          <div className="rounded-lg border border-hairline/70 bg-base/50 p-3">
            <span className="font-tel text-xs text-mute block">Season</span>
            <span className="font-tel text-xl font-medium text-ink">{seasonYear}</span>
          </div>
          <div className="rounded-lg border border-hairline/70 bg-base/50 p-3">
            <span className="font-tel text-xs text-mute block">Max consecutive</span>
            <span className="font-tel text-xl font-medium text-ink">{maxConsecutive} <span className="text-xs text-mute font-normal">races</span></span>
          </div>
          <div className="rounded-lg border border-hairline/70 bg-base/50 p-3">
            <span className="font-tel text-xs text-mute block">Summer break</span>
            <span className="font-tel text-base font-medium text-ink">
              {summerBreak ? `W${summerBreak.start + 1}–W${summerBreak.end + 1}` : "None"}
            </span>
          </div>
        </div>
      </section>

      <section
        aria-label="Optimization command"
        className="sticky bottom-0 z-30 flex items-center justify-between gap-3 rounded-xl border border-hairline bg-lift px-4 py-3 shadow-2xl"
      >
        <div className="min-w-0 font-tel">
          <p className="text-sm text-ink">
            <span className="text-lg font-medium tabular-nums">{selectedCount}</span> / {MIN_RACES}–{MAX_RACES} circuits
          </p>
          <p role="status" className={`text-xs ${ready ? "text-pass" : "text-mute"}`}>
            {disabledReason ?? "Ready to optimize"}
          </p>
        </div>
        <button
          type="button"
          onClick={onOptimize}
          disabled={!ready}
          className="min-h-11 shrink-0 rounded-lg bg-rosso px-4 py-2 font-display text-base font-medium text-white transition-colors hover:bg-rosso-hi disabled:opacity-40 disabled:hover:bg-rosso sm:px-8"
        >
          Run optimization
        </button>
      </section>
    </>
  );
}
