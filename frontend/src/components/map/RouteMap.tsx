"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { DARK_STYLE as STYLE, ensureWorkerUrl, maplibregl } from "@/components/map/maplibre";
import { greatCirclePoints } from "@/lib/geo";
import type { HoverTarget, RunPayload } from "@/lib/types";

interface Props {
  run: RunPayload;
  hovered: HoverTarget;
}

function applyHighlightFilters(map: maplibregl.Map, segmentIds: string[], raceIds: string[]) {
  if (map.getLayer("route-hi")) {
    map.setFilter("route-hi", segmentIds.length
      ? ["in", ["get", "segment_id"], ["literal", segmentIds]]
      : ["==", ["get", "segment_id"], ""]);
  }
  if (map.getLayer("race-hi")) {
    map.setFilter("race-hi", raceIds.length
      ? ["in", ["get", "race_id"], ["literal", raceIds]]
      : ["==", ["get", "race_id"], ""]);
  }
}

// A small right-pointing triangle; the map turns it along each route line.
function arrowImage(): ImageData {
  const size = 24;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.beginPath();
  ctx.moveTo(5, 3);
  ctx.lineTo(21, 12);
  ctx.lineTo(5, 21);
  ctx.closePath();
  ctx.fillStyle = "#f5f5f4";
  ctx.strokeStyle = "#0a0a0b";
  ctx.lineWidth = 2;
  ctx.fill();
  ctx.stroke();
  return ctx.getImageData(0, 0, size, size);
}

// Interactive route map: consumes API races/segments only.
// Great-circle arcs; hover sync via race_id/segment_id with timeline + legs.
// Loaded with ssr:false (WebGL needs window).
export function RouteMap({ run, hovered }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const highlightRef = useRef({ segmentIds: [] as string[], raceIds: [] as string[] });

  const points = useMemo(
    () => ({
      type: "FeatureCollection" as const,
      features: run.calendar.races.map((r, i) => ({
        type: "Feature" as const,
        geometry: { type: "Point" as const, coordinates: [r.longitude, r.latitude] as [number, number] },
        properties: { race_id: r.race_id, name: r.circuit_name, seq: i + 1 },
      })),
    }),
    [run],
  );

  const lines = useMemo(() => {
    const byRace = new Map(run.calendar.races.map((r) => [r.race_id, r]));
    return {
      type: "FeatureCollection" as const,
      features: run.segments.map((s) => {
        const a = byRace.get(s.from_race_id)!;
        const b = byRace.get(s.to_race_id)!;
        return {
          type: "Feature" as const,
          geometry: {
            type: "LineString" as const,
            coordinates: greatCirclePoints(a.latitude, a.longitude, b.latitude, b.longitude),
          },
          properties: { segment_id: s.segment_id, from_race: s.from_race_id, to_race: s.to_race_id },
        };
      }),
    };
  }, [run]);

  const highlightSegmentIds = useMemo(() => {
    if (!hovered) return [];
    if (hovered.kind === "segment") return [hovered.id];
    return run.segments
      .filter((s) => s.from_race_id === hovered.id || s.to_race_id === hovered.id)
      .map((s) => s.segment_id);
  }, [hovered, run]);

  const highlightRaceIds = useMemo(() => {
    if (!hovered) return [];
    if (hovered.kind === "race") return [hovered.id];
    const seg = run.segments.find((s) => s.segment_id === hovered.id);
    return seg ? [seg.from_race_id, seg.to_race_id] : [];
  }, [hovered, run]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    let map: maplibregl.Map | null = null;
    try {
      ensureWorkerUrl();
      map = new maplibregl.Map({ container: containerRef.current, style: STYLE, center: [10, 30], zoom: 1.2 });
    } catch (e: unknown) {
      setFailed(e instanceof Error ? e.message : "WebGL unavailable.");
      return;
    }
    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl(), "top-right");
    map.on("load", () => {
      containerRef.current?.setAttribute("data-map-loaded", "true");
      map!.addSource("route", { type: "geojson", data: lines });
      map!.addSource("races", { type: "geojson", data: points });
      map!.addLayer({ id: "route-base", type: "line", source: "route", paint: { "line-color": "#d4d4d8", "line-width": 2, "line-opacity": 0.85 } });
      map!.addLayer({ id: "route-hi", type: "line", source: "route", paint: { "line-color": "#e10600", "line-width": 3.5 }, filter: ["==", ["get", "segment_id"], ""] });
      // On a phone, numbers that would pile up stay hidden until zoomed in.
      const wide = map!.getContainer().clientWidth >= 640;
      map!.addImage("arrow", arrowImage(), { pixelRatio: 2 });
      map!.addLayer({
        id: "route-arrows", type: "symbol", source: "route",
        layout: { "symbol-placement": "line-center", "icon-image": "arrow", "icon-allow-overlap": true, "icon-ignore-placement": true },
      });
      map!.addLayer({ id: "race-base", type: "circle", source: "races", paint: { "circle-color": "#ffeb00", "circle-radius": 9, "circle-stroke-color": "#0a0a0b", "circle-stroke-width": 1.5 } });
      map!.addLayer({ id: "race-hi", type: "circle", source: "races", paint: { "circle-color": "#e10600", "circle-radius": 12 }, filter: ["==", ["get", "race_id"], ""] });
      map!.addLayer({
        id: "race-labels", type: "symbol", source: "races",
        layout: { "text-field": ["get", "seq"], "text-size": 11, "text-padding": 0, "text-allow-overlap": wide },
        paint: { "text-color": "#0a0a0b" },
      });
      applyHighlightFilters(map!, highlightRef.current.segmentIds, highlightRef.current.raceIds);
      const bounds = new maplibregl.LngLatBounds();
      for (const f of points.features) bounds.extend(f.geometry.coordinates);
      map!.fitBounds(bounds, { padding: { top: 40, right: 60, bottom: 60, left: 40 } });
    });
    return () => {
      map?.remove();
      mapRef.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    highlightRef.current = { segmentIds: highlightSegmentIds, raceIds: highlightRaceIds };
  }, [highlightSegmentIds, highlightRaceIds]);

  // NOTE: the page keys this component by run_id, so sources are built fresh
  // per run in the onload handler above; no setData refresh needed.

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    applyHighlightFilters(map, highlightSegmentIds, highlightRaceIds);
  }, [highlightSegmentIds, highlightRaceIds]);

  if (failed) return <p role="alert" className="rounded-lg border border-rosso-ink/40 bg-card p-4 text-sm text-rosso-ink">Map unavailable: {failed}</p>;

  return <div ref={containerRef} aria-label="Route map" className="h-96 w-full rounded-xl border border-hairline md:h-[560px]" />;
}
