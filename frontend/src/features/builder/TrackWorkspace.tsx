"use client";

import { useMemo, useState } from "react";
import { AvailableTracksPane } from "@/features/builder/AvailableTracksPane";
import { SelectedTracksPane } from "@/features/builder/SelectedTracksPane";
import type { Circuit } from "@/lib/types";

// Central workspace: the two-pane interaction is the product centerpiece.
// Both panes derive from canonical circuits + selectedIds — the
// selectedTrackIds invariant is unchanged, only the presentation is new.
interface Props {
  circuits: Circuit[];
  selectedIds: string[];
  seasonYear: number;
  onToggle: (id: string) => void;
  onClear: () => void;
}

export function TrackWorkspace({ circuits, selectedIds, seasonYear, onToggle, onClear }: Props) {
  const [chosenTab, setTab] = useState<"selected" | "available" | null>(null);
  // An empty draft opens on the circuits to add.
  const tab = chosenTab ?? (selectedIds.length === 0 ? "available" : "selected");
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selected = useMemo(
    () => selectedIds.map((id) => circuits.find((c) => c.id === id)).filter((c): c is Circuit => Boolean(c)),
    [circuits, selectedIds],
  );
  const available = useMemo(() => circuits.filter((c) => !selectedSet.has(c.id)), [circuits, selectedSet]);

  const toggle = (id: string) => {
    setTab(tab);
    // The clicked row leaves this list, so move focus to its neighbour.
    const row = document.activeElement?.closest("li");
    const neighbour = row?.nextElementSibling ?? row?.previousElementSibling;
    neighbour?.querySelector("button")?.focus({ preventScroll: true });
    onToggle(id);
  };

  return (
    <section aria-label="Track selection">
      {/* Mobile tabs preserve the two-pane semantics on narrow screens:
          same DOM/state, CSS-only visibility. Desktop always shows both. */}
      <div className="mb-2 grid grid-cols-2 gap-2 md:hidden" role="tablist" aria-label="Track panes">
        {(["selected", "available"] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`min-h-10 rounded-lg border px-3 py-2 text-sm transition-colors ${
              tab === t ? "border-hairline bg-lift text-ink" : "border-hairline text-mute"
            }`}
          >
            {t === "selected" ? `Your calendar (${selected.length})` : `Available (${available.length})`}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className={tab === "selected" ? "" : "hidden md:block"}>
          <SelectedTracksPane circuits={selected} seasonYear={seasonYear} onToggle={toggle} onClear={onClear} />
        </div>
        <div className={tab === "available" ? "" : "hidden md:block"}>
          <AvailableTracksPane circuits={available} seasonYear={seasonYear} onToggle={toggle} />
        </div>
      </div>
    </section>
  );
}
