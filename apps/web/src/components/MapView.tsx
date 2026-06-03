import { useEffect, useMemo, useState } from "react";
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { CalendarEvent, Worker } from "../types";
import { useGeocodedEvents } from "../lib/useGeocode";
import type { LatLng } from "../lib/geocode";
import {
  DEPOT,
  buildSchedule,
  fmtTime,
  kmToMin,
  optimizeRoute,
  totalDistanceKm,
  type RouteStop,
  type ScheduledStop,
} from "../lib/route";
import { RoutePanel, type PanelStop } from "./RoutePanel";
import { UNASSIGNED_KEY } from "./WorkerSidebar";

interface Props {
  events: CalendarEvent[]; // events of the selected day, filtered to visible rows
  workers: Worker[];
  visible: Set<string>;
  date: string; // yyyy-MM-dd
  onApply: (updates: { id: string; start: string; end: string }[]) => void;
}

const FALLBACK_COLOR = "#64748b";

// --- Marker icons (FR-7/FR-8/FR-9) ------------------------------------------
const numIcon = (n: number, color: string) =>
  L.divIcon({
    className: "",
    html: `<div class="map-pin map-pin--num" style="--c:${color}">${n}</div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });

const dotIcon = (color: string | null) =>
  L.divIcon({
    className: "",
    html: color
      ? `<div class="map-pin map-pin--dot" style="--c:${color}"></div>`
      : `<div class="map-pin map-pin--dot map-pin--unassigned"></div>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7],
  });

const depotIcon = L.divIcon({
  className: "",
  html: `<div class="map-pin map-pin--depot"><span>D</span></div>`,
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

// Refit the viewport whenever the set of plotted coordinates changes.
function FitBounds({ points }: { points: LatLng[] }) {
  const map = useMap();
  const signature = points.map((p) => `${p.lat},${p.lng}`).join("|");
  useEffect(() => {
    if (!points.length) return;
    map.fitBounds(
      L.latLngBounds(points.map((p) => [p.lat, p.lng])),
      { padding: [40, 40] },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, map]);
  return null;
}

const localMinutes = (iso: string) => {
  const d = new Date(iso);
  return d.getHours() * 60 + d.getMinutes();
};

const durationMin = (e: CalendarEvent) =>
  Math.max(
    5,
    Math.round((new Date(e.end).getTime() - new Date(e.start).getTime()) / 60000),
  );

const STATUS_LABELS: Record<CalendarEvent["status"], string> = {
  scheduled: "Đã lên lịch",
  in_progress: "Đang làm",
  done: "Hoàn thành",
  cancelled: "Đã huỷ",
};

export function MapView({ events, workers, visible, date, onApply }: Props) {
  const { results, retry, override } = useGeocodedEvents(events);

  const colorFor = (workerId: string | null) =>
    workers.find((w) => w.id === workerId)?.color ?? FALLBACK_COLOR;

  // Route mode kicks in when exactly one technician is visible (FR-6).
  const soloWorker = useMemo(() => {
    const ids = [...visible].filter((k) => k !== UNASSIGNED_KEY);
    return ids.length === 1
      ? (workers.find((w) => w.id === ids[0]) ?? null)
      : null;
  }, [visible, workers]);

  // The solo technician's geocoded jobs, in original start-time order.
  const routeEvents = useMemo(() => {
    if (!soloWorker) return [];
    return events
      .filter(
        (e) => e.workerId === soloWorker.id && results[e.id]?.status === "success",
      )
      .sort((a, b) => a.start.localeCompare(b.start));
  }, [events, soloWorker, results]);

  const failedEvents = useMemo(() => {
    if (!soloWorker) return [];
    return events.filter(
      (e) => e.workerId === soloWorker.id && results[e.id]?.status === "failed",
    );
  }, [events, soloWorker, results]);

  const pendingCount = soloWorker
    ? events.filter(
        (e) => e.workerId === soloWorker.id && results[e.id]?.status === "pending",
      ).length
    : 0;

  // --- Stop order (manual baseline = start-time order; FR-13 reorders it) ---
  const [order, setOrder] = useState<string[]>([]);
  const [optimized, setOptimized] = useState(false);
  const routeIdsSignature = routeEvents.map((e) => e.id).join("|");

  useEffect(() => {
    setOrder((prev) => {
      const ids = routeEvents.map((e) => e.id);
      const kept = prev.filter((id) => ids.includes(id));
      const added = ids.filter((id) => !kept.includes(id));
      return [...kept, ...added];
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeIdsSignature]);

  const eventById = useMemo(
    () => new Map(events.map((e) => [e.id, e])),
    [events],
  );

  const toRouteStop = (id: string): RouteStop | null => {
    const e = eventById.get(id);
    const coords = results[id]?.coords;
    if (!e || !coords) return null;
    return { eventId: id, coords, durationMin: durationMin(e) };
  };

  const stops = order
    .map(toRouteStop)
    .filter((s): s is RouteStop => s !== null);

  // Baseline for the before/after comparison (FR-11): original start order.
  const baselineStops = routeEvents
    .map((e) => toRouteStop(e.id))
    .filter((s): s is RouteStop => s !== null);
  const baseKm = totalDistanceKm(DEPOT, baselineStops);
  const totalKm = totalDistanceKm(DEPOT, stops);

  // Anchor the schedule so the first stop keeps the day's earliest start time.
  const earliestStart = routeEvents.length
    ? Math.min(...routeEvents.map((e) => localMinutes(e.start)))
    : 8 * 60;
  const dayStartMin = stops.length
    ? Math.max(
        0,
        earliestStart -
          kmToMin(totalDistanceKm(DEPOT, stops.slice(0, 1))),
      )
    : earliestStart;
  const schedule = buildSchedule(DEPOT, stops, dayStartMin);

  const panelStops: PanelStop[] = schedule.map((s, i) => ({
    event: eventById.get(s.eventId)!,
    index: i + 1,
    eta: fmtTime(s.startMin),
    legKm: s.legKm,
    travelMin: s.travelMin,
  }));

  // --- Actions ----------------------------------------------------------------
  const handleOptimize = () => {
    setOrder(optimizeRoute(DEPOT, stops).map((s) => s.eventId));
    setOptimized(true);
  };

  const handleReorder = (fromId: string, toId: string) => {
    setOrder((prev) => {
      const next = [...prev];
      const from = next.indexOf(fromId);
      const to = next.indexOf(toId);
      if (from < 0 || to < 0 || from === to) return prev;
      next.splice(to, 0, next.splice(from, 1)[0]);
      return next;
    });
    setOptimized(false);
  };

  // --- Apply (FR-12) + shifted-times confirmation (FR-14) ---------------------
  const [applyOpen, setApplyOpen] = useState(false);
  const [geoTarget, setGeoTarget] = useState<CalendarEvent | null>(null);

  const minutesToIso = (min: number) =>
    new Date(
      new Date(`${date}T00:00:00`).getTime() + min * 60000,
    ).toISOString();

  const shifts = schedule
    .map((s: ScheduledStop) => {
      const e = eventById.get(s.eventId)!;
      return {
        event: e,
        oldTime: fmtTime(localMinutes(e.start)),
        newTime: fmtTime(s.startMin),
        startIso: minutesToIso(s.startMin),
        endIso: minutesToIso(s.endMin),
      };
    })
    .filter((s) => s.oldTime !== s.newTime);

  const confirmApply = () => {
    onApply(
      shifts.map((s) => ({
        id: s.event.masterId,
        start: s.startIso,
        end: s.endIso,
      })),
    );
    setApplyOpen(false);
    setOptimized(false);
  };

  // --- Map content -------------------------------------------------------------
  const plotted: LatLng[] = [];
  if (soloWorker) {
    plotted.push(DEPOT, ...stops.map((s) => s.coords));
  } else {
    for (const e of events) {
      const c = results[e.id]?.coords;
      if (c) plotted.push(c);
    }
  }

  const popup = (e: CalendarEvent, ord?: number) => (
    <Popup>
      <div className="map-popup">
        <div className="map-popup__title">{e.title}</div>
        {e.customerName && <div className="map-popup__row">{e.customerName}</div>}
        {e.address && <div className="map-popup__row">{e.address}</div>}
        <div className="map-popup__row">
          {fmtTime(localMinutes(e.start))}–{fmtTime(localMinutes(e.end))} ·{" "}
          {STATUS_LABELS[e.status]}
          {ord ? ` · điểm dừng #${ord}` : ""}
        </div>
      </div>
    </Popup>
  );

  return (
    <div className="mapview">
      <div className="map-panel">
        <MapContainer
          center={[DEPOT.lat, DEPOT.lng]}
          zoom={13}
          className="map-canvas"
        >
          <TileLayer
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          />
          <FitBounds points={plotted} />

          {soloWorker ? (
            <>
              {/* FR-9: shared depot as route start (worker home = later phase) */}
              <Marker position={[DEPOT.lat, DEPOT.lng]} icon={depotIcon}>
                <Popup>
                  <div className="map-popup">
                    <div className="map-popup__title">Điểm xuất phát</div>
                    <div className="map-popup__row">Depot chung (văn phòng)</div>
                  </div>
                </Popup>
              </Marker>
              {stops.length > 0 && (
                <Polyline
                  positions={[
                    [DEPOT.lat, DEPOT.lng],
                    ...stops.map((s) => [s.coords.lat, s.coords.lng] as [number, number]),
                  ]}
                  pathOptions={{
                    color: soloWorker.color,
                    weight: 4,
                    opacity: 0.85,
                    dashArray: "8 8",
                  }}
                />
              )}
              {stops.map((s, i) => {
                const e = eventById.get(s.eventId)!;
                return (
                  <Marker
                    key={s.eventId}
                    position={[s.coords.lat, s.coords.lng]}
                    icon={numIcon(i + 1, soloWorker.color)}
                  >
                    {popup(e, i + 1)}
                  </Marker>
                );
              })}
            </>
          ) : (
            events.map((e) => {
              const c = results[e.id]?.coords;
              if (!c) return null;
              return (
                <Marker
                  key={e.id}
                  position={[c.lat, c.lng]}
                  icon={dotIcon(e.workerId ? colorFor(e.workerId) : null)}
                >
                  {popup(e)}
                </Marker>
              );
            })
          )}
        </MapContainer>
      </div>

      <RoutePanel
        soloWorker={soloWorker}
        stops={panelStops}
        failed={failedEvents}
        pendingCount={pendingCount}
        totalKm={totalKm}
        baseKm={baseKm}
        optimized={optimized}
        onOptimize={handleOptimize}
        onApply={() => setApplyOpen(true)}
        onReorder={handleReorder}
        onFix={setGeoTarget}
      />

      {applyOpen && (
        <div className="dialog-backdrop" onClick={() => setApplyOpen(false)}>
          <div
            className="dialog dialog--narrow"
            onClick={(e) => e.stopPropagation()}
          >
            <h2>Áp dụng lộ trình?</h2>
            {shifts.length > 0 ? (
              <>
                <p className="dialog-note">
                  Các job sau sẽ <b>đổi giờ bắt đầu</b> (giữ nguyên thời lượng).
                  Kiểm tra trước khi xác nhận.
                </p>
                <div className="shift-list">
                  {shifts.map((s) => (
                    <div key={s.event.id} className="shift">
                      <span className="shift__name">{s.event.title}</span>
                      <span className="shift__old">{s.oldTime}</span>
                      <span className="shift__arrow">→</span>
                      <span className="shift__new">{s.newTime}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="route-panel__muted">
                Không có job nào bị lệch giờ — lịch đã khớp lộ trình.
              </p>
            )}
            <div className="dialog-actions">
              <span className="dialog-actions__spacer" />
              <button className="btn" onClick={() => setApplyOpen(false)}>
                Huỷ
              </button>
              <button
                className="btn btn--primary"
                onClick={confirmApply}
                disabled={shifts.length === 0}
              >
                Áp dụng
              </button>
            </div>
          </div>
        </div>
      )}

      {geoTarget && (
        <GeocodeFixDialog
          event={geoTarget}
          onClose={() => setGeoTarget(null)}
          onRetry={() => {
            retry(geoTarget);
            setGeoTarget(null);
          }}
          onSave={(coords) => {
            override(geoTarget, coords);
            setGeoTarget(null);
          }}
        />
      )}
    </div>
  );
}

// Manual-coordinates dialog for jobs whose address failed to geocode (FR-3/4).
function GeocodeFixDialog({
  event,
  onClose,
  onRetry,
  onSave,
}: {
  event: CalendarEvent;
  onClose: () => void;
  onRetry: () => void;
  onSave: (coords: LatLng) => void;
}) {
  const [lat, setLat] = useState(String(DEPOT.lat));
  const [lng, setLng] = useState(String(DEPOT.lng));
  const [error, setError] = useState("");

  const save = () => {
    const coords = { lat: parseFloat(lat), lng: parseFloat(lng) };
    if (Number.isNaN(coords.lat) || Number.isNaN(coords.lng)) {
      setError("Toạ độ không hợp lệ");
      return;
    }
    onSave(coords);
  };

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div className="dialog dialog--narrow" onClick={(e) => e.stopPropagation()}>
        <h2>Job chưa lên bản đồ</h2>
        <p className="dialog-note">
          Không tìm được toạ độ cho địa chỉ — thử geocode lại hoặc nhập toạ độ
          thủ công.
        </p>
        <p className="geo-fix__job">
          <b>{event.title}</b>
          <br />
          <span className="route-panel__muted">
            “{event.address ?? "(chưa có địa chỉ)"}”
          </span>
        </p>
        <div className="dialog-row">
          <label>
            Latitude
            <input value={lat} onChange={(e) => setLat(e.target.value)} />
          </label>
          <label>
            Longitude
            <input value={lng} onChange={(e) => setLng(e.target.value)} />
          </label>
        </div>
        {error && <p className="dialog-error">{error}</p>}
        <div className="dialog-actions">
          <button className="btn" onClick={onRetry} disabled={!event.address}>
            Thử geocode lại
          </button>
          <span className="dialog-actions__spacer" />
          <button className="btn" onClick={onClose}>
            Đóng
          </button>
          <button className="btn btn--primary" onClick={save}>
            Lưu toạ độ
          </button>
        </div>
      </div>
    </div>
  );
}
