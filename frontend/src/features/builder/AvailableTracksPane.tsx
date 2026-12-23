"use client";

import { useMemo, useState } from "react";
import { CircuitRow } from "@/features/builder/CircuitRow";
import { SectionLabel } from "@/features/shared/SectionLabel";
import { distinctRegions, displayRegion } from "@/features/geography/region";
import type { Circuit } from "@/lib/types";

interface Props {
  circuits: Circuit[]; // available only, alphabetical
  seasonYear: number;
  onToggle: (id: string) => void;
}

// "Sao Paulo" finds "São Paulo".
const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function AvailableTracksPane({ circuits, seasonYear, onToggle }: Props) {
  const [query, setQuery] = useState("");
  const [regionChoice, setRegion] = useState<string>("All");
  const regions = useMemo(() => distinctRegions(circuits), [circuits]);
  // A region's filter disappears once all its circuits are selected.
  const region = regions.includes(regionChoice) ? regionChoice : "All";

  const visible = useMemo(() => {
    const q = fold(query.trim());
    return circuits.filter(
      (c) =>
        (region === "All" || displayRegion(c.region) === region) &&
        fold(`${c.name} ${c.city} ${c.country}`).includes(q),
    );
  }, [circuits, region, query]);

  return (
    <div className="h-full rounded-xl border border-hairline bg-card p-4">
      <SectionLabel>Available circuits</SectionLabel>
      <p className="mb-2 font-tel text-xs text-mute">Available ({visible.length})</p>
      <label className="mb-2 block">
        <span className="sr-only">Search available tracks</span>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by circuit, city or country"
          className="h-10 w-full rounded-lg border border-hairline bg-base px-3 text-sm text-ink placeholder:text-mute"
        />
      </label>
      <div className="mb-2 flex flex-wrap gap-1" role="group" aria-label="Filter by region">
        {["All", ...regions].map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setRegion(r)}
            aria-pressed={region === r}
            className={`min-h-10 rounded-md border px-3 font-tel text-xs transition-colors ${
              region === r
                ? "border-hairline bg-lift text-ink"
                : "border-hairline text-mute hover:bg-lift hover:text-ink"
            }`}
          >
            {r}
          </button>
        ))}
      </div>
      <ul className="max-h-96 space-y-1 overflow-y-auto" aria-label="Available tracks">
          {visible.map((c) => (
            <li key={c.id}>
              <CircuitRow circuit={c} seq={null} seasonYear={seasonYear} onToggle={onToggle} />
            </li>
          ))}
        {visible.length === 0 && (
          <li className="text-sm text-mute">No tracks match{query.trim() === "" ? " this filter" : ` “${query}”`}.</li>
        )}
      </ul>
    </div>
  );
}
