// Client-side geocoding via Nominatim (OpenStreetMap) — the free, no-API-key
// option chosen for the MVP (see docs/requirements-route-optimization.md §8).
//
// Nominatim's usage policy requires:
//   - at most ~1 request/second  -> we serialise calls through a queue
//   - a descriptive User-Agent / Referer (the browser sets Referer for us)
// To avoid re-hitting the service we cache every result in localStorage, and
// allow manual lat/lng overrides for addresses that fail to geocode (FR-4).

export type GeocodeStatus = "pending" | "success" | "failed";

export interface LatLng {
  lat: number;
  lng: number;
}

export interface GeocodeResult {
  status: GeocodeStatus;
  coords: LatLng | null;
}

const CACHE_KEY = "ac-geocode-cache-v1";
const OVERRIDE_KEY = "ac-geocode-overrides-v1";
const ENDPOINT = "https://nominatim.openstreetmap.org/search";
const MIN_INTERVAL_MS = 1100; // a touch over 1s to respect the rate limit

// Bias results toward Da Nang, Vietnam so short street addresses resolve well.
const VIEWBOX = "108.05,16.15,108.35,15.95"; // left,top,right,bottom (lng,lat)

type Cache = Record<string, LatLng | null>; // null = looked up, no result
type Overrides = Record<string, LatLng>; // manual coords keyed by address

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full / unavailable — degrade silently */
  }
}

const norm = (address: string) => address.trim().toLowerCase();

// --- Manual overrides (FR-4) -----------------------------------------------
export function getOverride(address: string): LatLng | null {
  return readJson<Overrides>(OVERRIDE_KEY, {})[norm(address)] ?? null;
}

export function setOverride(address: string, coords: LatLng): void {
  const o = readJson<Overrides>(OVERRIDE_KEY, {});
  o[norm(address)] = coords;
  writeJson(OVERRIDE_KEY, o);
  // An override also satisfies the cache, so the queue never queries it.
  const c = readJson<Cache>(CACHE_KEY, {});
  c[norm(address)] = coords;
  writeJson(CACHE_KEY, c);
}

// Synchronous read of whatever we already know for an address (cache/override),
// without triggering a network call. Used to render markers immediately.
export function peek(address: string): GeocodeResult {
  const override = getOverride(address);
  if (override) return { status: "success", coords: override };
  const cache = readJson<Cache>(CACHE_KEY, {});
  if (norm(address) in cache) {
    const coords = cache[norm(address)];
    return { status: coords ? "success" : "failed", coords };
  }
  return { status: "pending", coords: null };
}

// --- Rate-limited queue ----------------------------------------------------
let chain: Promise<unknown> = Promise.resolve();
let lastAt = 0;

function delay(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchNominatim(address: string): Promise<LatLng | null> {
  const url =
    `${ENDPOINT}?format=jsonv2&limit=1&countrycodes=vn` +
    `&viewbox=${VIEWBOX}&bounded=0&q=${encodeURIComponent(address)}`;
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`Nominatim ${res.status}`);
  const data = (await res.json()) as Array<{ lat: string; lon: string }>;
  if (!data.length) return null;
  return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
}

// Geocode an address, returning a cached result instantly when available and
// otherwise enqueuing a rate-limited Nominatim lookup. Never throws — a network
// failure resolves to { status: "failed" } so the UI can offer a retry.
export function geocode(address: string): Promise<GeocodeResult> {
  const cached = peek(address);
  if (cached.status !== "pending") return Promise.resolve(cached);

  const run = async (): Promise<GeocodeResult> => {
    const wait = MIN_INTERVAL_MS - (Date.now() - lastAt);
    if (wait > 0) await delay(wait);
    lastAt = Date.now();
    try {
      const coords = await fetchNominatim(address);
      const cache = readJson<Cache>(CACHE_KEY, {});
      cache[norm(address)] = coords; // store null too, so we don't retry forever
      writeJson(CACHE_KEY, cache);
      return { status: coords ? "success" : "failed", coords };
    } catch {
      return { status: "failed", coords: null }; // transient — not cached
    }
  };

  // Serialise onto the shared chain so calls fire one-at-a-time.
  const result = chain.then(run, run);
  chain = result.catch(() => undefined);
  return result;
}

// Force a fresh lookup (used by the "Retry" action), bypassing the cache.
export function retryGeocode(address: string): Promise<GeocodeResult> {
  const cache = readJson<Cache>(CACHE_KEY, {});
  delete cache[norm(address)];
  writeJson(CACHE_KEY, cache);
  return geocode(address);
}
