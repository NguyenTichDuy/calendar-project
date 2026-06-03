// Route maths for the dispatch map (docs/requirements-route-optimization.md).
// MVP distance matrix is straight-line Haversine (§8); upgrade path is OSRM.

import type { LatLng } from "./geocode";

// Shared depot used as the route start when a technician has no home location.
// Worker.homeLat/homeLng is a backend change planned for a later phase (§11.1).
export const DEPOT: LatLng = { lat: 16.0544, lng: 108.2022 }; // Da Nang office
export const AVG_SPEED_KMH = 24; // assumed urban driving speed
export const DEFAULT_BUFFER_MIN = 10; // slack between jobs (AppSettings later)

export interface RouteStop {
  eventId: string;
  coords: LatLng;
  durationMin: number; // job duration, preserved on apply (FR-12)
}

export function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) *
      Math.cos((b.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export const kmToMin = (km: number) => Math.round((km / AVG_SPEED_KMH) * 60);

// Distance of each leg: depot -> stop1 -> stop2 -> ... (km).
export function legDistances(depot: LatLng, stops: RouteStop[]): number[] {
  const pts = [depot, ...stops.map((s) => s.coords)];
  const legs: number[] = [];
  for (let i = 1; i < pts.length; i++) legs.push(haversineKm(pts[i - 1], pts[i]));
  return legs;
}

export function totalDistanceKm(depot: LatLng, stops: RouteStop[]): number {
  return legDistances(depot, stops).reduce((a, b) => a + b, 0);
}

// --- TSP heuristic: nearest-neighbor + 2-opt (FR-10) ------------------------
// Fixed start (depot), open end. Good enough for <= 25 stops (NFR-1).

function nearestNeighbor(depot: LatLng, stops: RouteStop[]): RouteStop[] {
  const left = [...stops];
  const result: RouteStop[] = [];
  let cur = depot;
  while (left.length) {
    let best = 0;
    for (let i = 1; i < left.length; i++) {
      if (haversineKm(cur, left[i].coords) < haversineKm(cur, left[best].coords))
        best = i;
    }
    const next = left.splice(best, 1)[0];
    result.push(next);
    cur = next.coords;
  }
  return result;
}

function twoOpt(depot: LatLng, route: RouteStop[]): RouteStop[] {
  let best = route;
  let bestKm = totalDistanceKm(depot, best);
  let improved = true;
  while (improved) {
    improved = false;
    for (let i = 0; i < best.length - 1; i++) {
      for (let j = i + 1; j < best.length; j++) {
        const candidate = [
          ...best.slice(0, i),
          ...best.slice(i, j + 1).reverse(),
          ...best.slice(j + 1),
        ];
        const km = totalDistanceKm(depot, candidate);
        if (km < bestKm - 1e-9) {
          best = candidate;
          bestKm = km;
          improved = true;
        }
      }
    }
  }
  return best;
}

export function optimizeRoute(depot: LatLng, stops: RouteStop[]): RouteStop[] {
  if (stops.length < 2) return stops;
  return twoOpt(depot, nearestNeighbor(depot, stops));
}

// --- Schedule (FR-12) --------------------------------------------------------
// next start = previous end + travel time (+ buffer); duration preserved.

export interface ScheduledStop {
  eventId: string;
  startMin: number; // minutes from local midnight
  endMin: number;
  travelMin: number; // travel into this stop
  legKm: number;
}

export function buildSchedule(
  depot: LatLng,
  stops: RouteStop[],
  dayStartMin: number,
  bufferMin: number = DEFAULT_BUFFER_MIN,
): ScheduledStop[] {
  const legs = legDistances(depot, stops);
  const out: ScheduledStop[] = [];
  let t = dayStartMin;
  stops.forEach((s, i) => {
    const travel = kmToMin(legs[i]);
    t += i === 0 ? travel : travel + bufferMin;
    out.push({
      eventId: s.eventId,
      startMin: t,
      endMin: t + s.durationMin,
      travelMin: travel,
      legKm: legs[i],
    });
    t += s.durationMin;
  });
  return out;
}

export const fmtTime = (min: number) =>
  `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
