"use client";

import { useRef } from "react";
import type { CalendarSource } from "@/lib/scenario-store";

interface Props {
  source: CalendarSource;
  officialCount: number;
  selectedCount: number;
  onChange: (s: CalendarSource) => void;
}

// Custom draft or official 2026 venue preset. Loading the preset over an
// existing selection asks first; the native dialog handles focus and Escape.
export function CalendarSourceSelector({ source, officialCount, selectedCount, onChange }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const handleSelect = (next: CalendarSource) => {
    if (next === source) return;
    if (next === "official-2026-venues" && selectedCount > 0) {
      dialogRef.current?.showModal();
      return;
    }
    onChange(next);
  };

  const handleConfirmSwitch = () => {
    dialogRef.current?.close();
    onChange("official-2026-venues");
  };

  return (
    <section aria-label="Calendar source" className="rounded-xl border border-hairline bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h2 className="font-display text-base font-medium text-ink">Choose your calendar source</h2>
          <p className="text-xs text-mute mt-0.5">
            Pick your own circuits, or start from the official 2026 venues and change them.
          </p>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2" role="group" aria-label="Calendar source">
        {/* Custom Mode */}
        <button
          type="button"
          onClick={() => handleSelect("custom")}
          aria-pressed={source === "custom"}
          className={`relative rounded-xl border p-4 text-left transition-colors ${
            source === "custom"
              ? "border-rosso bg-lift/80 shadow-sm"
              : "border-hairline bg-card hover:bg-lift/40"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 font-display text-[15px] font-medium">
              <span
                aria-hidden="true"
                className={`h-2.5 w-2.5 rounded-full ${source === "custom" ? "bg-rosso" : "bg-mute/40"}`}
              />
              Custom calendar
            </span>
            {source === "custom" && (
              <span className="rounded bg-rosso/15 px-2 py-0.5 font-tel text-[11px] font-medium text-rosso-ink">
                Selected
              </span>
            )}
          </div>
          <p className="mt-2 text-xs leading-relaxed text-mute">
            Choose any 20–24 circuits. Each one hosts one race.
          </p>
          {source === "official-2026-venues" && (
            <p className="mt-2 text-[11px] text-mute/80">
              Switching to Custom keeps these circuits.
            </p>
          )}
        </button>

        {/* Official 2026 Preset Mode */}
        <button
          type="button"
          onClick={() => handleSelect("official-2026-venues")}
          aria-pressed={source === "official-2026-venues"}
          className={`relative rounded-xl border p-4 text-left transition-colors ${
            source === "official-2026-venues"
              ? "border-rosso bg-lift/80 shadow-sm"
              : "border-hairline bg-card hover:bg-lift/40"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 font-display text-[15px] font-medium">
              <span
                aria-hidden="true"
                className={`h-2.5 w-2.5 rounded-full ${source === "official-2026-venues" ? "bg-rosso" : "bg-mute/40"}`}
              />
              Official season
            </span>
            <div className="flex items-center gap-1.5">
              <span className="rounded border border-hairline px-2 py-0.5 font-tel text-[11px] text-mute">
                {officialCount} venues
              </span>
              {source === "official-2026-venues" && (
                <span className="rounded bg-rosso/15 px-2 py-0.5 font-tel text-[11px] font-medium text-rosso-ink">
                  Selected
                </span>
              )}
            </div>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-mute">
            Load the {officialCount} official 2026 venues. The optimizer assigns dates and order.
          </p>
          <p className="mt-2 text-[11px] text-mute/80">
            {source === "official-2026-venues"
              ? "Add or remove a circuit to turn this into a custom calendar."
              : "Loading it replaces your current selection."}
          </p>
        </button>
      </div>

      {/* Confirmation Modal */}
      <dialog
        ref={dialogRef}
        aria-labelledby="confirm-official-title"
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-hairline bg-card p-6 text-ink shadow-xl backdrop:bg-black/60 backdrop:backdrop-blur-sm"
      >
        <h3 id="confirm-official-title" className="font-display text-lg font-medium text-ink">
          Replace current selection?
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-mute">
          You currently have <span className="font-tel text-ink font-semibold">{selectedCount}</span> circuit
          {selectedCount === 1 ? "" : "s"} selected. Loading the official 2026 preset will replace your selection
          with the predefined {officialCount}-venue calendar.
        </p>
        <div className="mt-5 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="rounded-lg border border-hairline px-4 py-2 font-tel text-xs font-medium text-mute hover:bg-lift hover:text-ink"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirmSwitch}
            className="rounded-lg bg-rosso px-4 py-2 font-tel text-xs font-medium text-white hover:bg-rosso-hi"
          >
            Replace with Official Set
          </button>
        </div>
      </dialog>
    </section>
  );
}
