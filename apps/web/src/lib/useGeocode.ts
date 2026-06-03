import { useEffect, useMemo, useState } from "react";
import type { CalendarEvent } from "../types";
import {
  geocode,
  peek,
  retryGeocode,
  setOverride,
  type GeocodeResult,
  type LatLng,
} from "./geocode";

// Resolves coordinates for a list of events: returns cached/override results
// synchronously and fills in the rest via the rate-limited Nominatim queue,
// updating state as each lookup resolves (FR-1, FR-2).
export function useGeocodedEvents(events: CalendarEvent[]) {
  const [results, setResults] = useState<Record<string, GeocodeResult>>({});

  // Stable signature so the effect only re-runs when the set of (id, address)
  // pairs actually changes — not on every parent re-render.
  const signature = useMemo(
    () => events.map((e) => `${e.id}:${e.address ?? ""}`).join("|"),
    [events],
  );

  useEffect(() => {
    let cancelled = false;

    const initial: Record<string, GeocodeResult> = {};
    for (const e of events) {
      initial[e.id] = e.address
        ? peek(e.address)
        : { status: "failed", coords: null };
    }
    setResults(initial);

    for (const e of events) {
      if (e.address && initial[e.id].status === "pending") {
        geocode(e.address).then((r) => {
          if (!cancelled) setResults((prev) => ({ ...prev, [e.id]: r }));
        });
      }
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  // Re-run the lookup for one address, bypassing the cache (FR-3 "retry").
  const retry = (event: CalendarEvent) => {
    if (!event.address) return;
    setResults((prev) => ({
      ...prev,
      [event.id]: { status: "pending", coords: null },
    }));
    retryGeocode(event.address).then((r) =>
      setResults((prev) => ({ ...prev, [event.id]: r })),
    );
  };

  // Persist a manual lat/lng override and surface it immediately (FR-4).
  const override = (event: CalendarEvent, coords: LatLng) => {
    if (!event.address) return;
    setOverride(event.address, coords);
    setResults((prev) => ({
      ...prev,
      [event.id]: { status: "success", coords },
    }));
  };

  return { results, retry, override };
}
