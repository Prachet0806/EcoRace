import { ImageResponse } from "next/og";
import { officialRun } from "@/lib/official-run";

export const alt = "EcoRace Planner: find the shortest race calendar";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Link preview, drawn once at build time.
export default function OpenGraphImage() {
  const km = Math.round(officialRun.metrics.total_distance_km).toLocaleString("en-US");
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "#0a0a0b", color: "#f5f5f4" }}>
        <div style={{ display: "flex", fontSize: 44 }}>
          EcoRace<span style={{ color: "#ff625b", marginLeft: 12 }}>Planner</span>
        </div>
        <div style={{ display: "flex", height: 10, margin: "28px 0 48px" }}>
          <div style={{ width: 600, background: "#e10600" }} />
          <div style={{ width: 440, background: "#ffeb00" }} />
        </div>
        <div style={{ display: "flex", fontSize: 76, lineHeight: 1.1 }}>Find the shortest race calendar</div>
        <div style={{ display: "flex", fontSize: 34, marginTop: 32, color: "#a8a8b0" }}>
          {`Official 2026 venues: ${officialRun.calendar.race_count} races in ${km} km`}
        </div>
      </div>
    ),
    size,
  );
}
