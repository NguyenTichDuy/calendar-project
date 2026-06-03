import { useState } from "react";
import type { CalendarEvent, Worker } from "../types";
import { kmToMin } from "../lib/route";

export interface PanelStop {
  event: CalendarEvent;
  index: number; // 1-based order
  eta: string; // "HH:mm" arrival
  legKm: number;
  travelMin: number;
}

interface Props {
  soloWorker: Worker | null;
  stops: PanelStop[];
  failed: CalendarEvent[];
  pendingCount: number;
  totalKm: number;
  baseKm: number;
  optimized: boolean;
  onOptimize: () => void;
  onApply: () => void;
  onReorder: (fromId: string, toId: string) => void;
  onFix: (event: CalendarEvent) => void;
}

const directionsUrl = (lat: number, lng: number) =>
  `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

export function RoutePanel({
  soloWorker,
  stops,
  failed,
  pendingCount,
  totalKm,
  baseKm,
  optimized,
  onOptimize,
  onApply,
  onReorder,
  onFix,
}: Props) {
  const [dragId, setDragId] = useState<string | null>(null);

  if (!soloWorker) {
    return (
      <aside className="route-panel">
        <div className="route-panel__header">
          <h2>Lộ trình</h2>
        </div>
        <div className="route-panel__empty">
          Tick <b>đúng một kỹ thuật viên</b> ở thanh bên trái để xem và tối ưu
          lộ trình của người đó.
        </div>
      </aside>
    );
  }

  const savedKm = baseKm - totalKm;
  const savedPct = baseKm > 0 ? Math.round((savedKm / baseKm) * 100) : 0;
  const canActOnStops = stops.length >= 2;

  return (
    <aside className="route-panel">
      <div className="route-panel__header">
        <h2>
          Lộ trình — {soloWorker.name}
          <span className={`route-state${optimized ? " route-state--opt" : ""}`}>
            {optimized ? "đã tối ưu" : "thứ tự thủ công"}
          </span>
        </h2>
      </div>

      <div className="route-stats">
        <div className="stat">
          <div className="stat__label">Quãng đường</div>
          <div className="stat__value">
            {totalKm.toFixed(1)} <small>km</small>
          </div>
          <div className="stat__base">ban đầu {baseKm.toFixed(1)} km</div>
        </div>
        <div className="stat">
          <div className="stat__label">Di chuyển</div>
          <div className="stat__value">
            {kmToMin(totalKm)} <small>ph</small>
          </div>
          <div className="stat__base">ban đầu {kmToMin(baseKm)} ph</div>
        </div>
        <div className="stat stat--save">
          <div className="stat__label">Tiết kiệm</div>
          <div className="stat__value">
            {Math.max(savedPct, 0)}
            <small>%</small>
          </div>
          <div className="stat__base">
            {savedKm > 0.05 ? `−${savedKm.toFixed(1)} km` : " "}
          </div>
        </div>
      </div>

      <div className="stops">
        {pendingCount > 0 && (
          <div className="route-panel__muted route-panel__pending">
            Đang tìm toạ độ {pendingCount} job…
          </div>
        )}

        {stops.map((s) => {
          const e = s.event;
          return (
            <div
              key={e.id}
              className="stop"
              draggable
              onDragStart={() => setDragId(e.id)}
              onDragOver={(ev) => {
                ev.preventDefault();
                ev.currentTarget.classList.add("over");
              }}
              onDragLeave={(ev) => ev.currentTarget.classList.remove("over")}
              onDrop={(ev) => {
                ev.preventDefault();
                ev.currentTarget.classList.remove("over");
                if (dragId) onReorder(dragId, e.id);
                setDragId(null);
              }}
            >
              <span
                className="stop__ord"
                style={{ background: soloWorker.color }}
              >
                {s.index}
              </span>
              <div className="stop__body">
                <div className="stop__title">{e.title}</div>
                <div className="stop__addr">{e.address}</div>
              </div>
              <div className="stop__right">
                <div className="stop__eta">{s.eta}</div>
                <div className="stop__leg">
                  +{s.travelMin}′ · {s.legKm.toFixed(1)} km
                </div>
              </div>
              <Directions event={e} onFix={onFix} />
            </div>
          );
        })}

        {failed.map((e) => (
          <div key={e.id} className="geo-warn">
            <div className="geo-warn__body">
              <b>{e.title}</b>
              <small>Không geocode được — chưa lên bản đồ</small>
            </div>
            <button className="btn btn--small" onClick={() => onFix(e)}>
              Xử lý
            </button>
          </div>
        ))}

        {stops.length === 0 && failed.length === 0 && pendingCount === 0 && (
          <div className="route-panel__empty">
            Kỹ thuật viên này chưa có job nào trong ngày.
          </div>
        )}
      </div>

      <div className="route-panel__footer">
        <div className="route-panel__row">
          <button className="btn" onClick={onOptimize} disabled={!canActOnStops}>
            ⟳ Tối ưu lộ trình
          </button>
          <button
            className="btn btn--primary"
            onClick={onApply}
            disabled={!canActOnStops}
          >
            Áp dụng
          </button>
        </div>
        <div className="route-panel__hint">
          Kéo-thả điểm dừng để sắp lại — tổng km/giờ cập nhật ngay.
        </div>
      </div>
    </aside>
  );
}

// "Chỉ đường" deep-link to Google Maps for a stop's destination (FR-15).
function Directions({
  event,
  onFix,
}: {
  event: CalendarEvent;
  onFix: (e: CalendarEvent) => void;
}) {
  // We only render this inside plotted stops, so coords exist; but the panel
  // doesn't carry them — recompute from the override/cache on click instead.
  const open = () => {
    import("../lib/geocode").then(({ peek }) => {
      const c = event.address ? peek(event.address).coords : null;
      if (c) window.open(directionsUrl(c.lat, c.lng), "_blank");
      else onFix(event);
    });
  };
  return (
    <button
      className="stop__dir"
      title="Chỉ đường (Google Maps)"
      onClick={open}
      aria-label="Chỉ đường"
    >
      ➤
    </button>
  );
}
