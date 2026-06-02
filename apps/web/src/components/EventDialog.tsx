import { useEffect, useState } from "react";
import type {
  CalendarEvent,
  CreateEventInput,
  EventStatus,
  Worker,
} from "../types";
import { EVENT_STATUSES } from "../types";
import { isoToLocalInput, localInputToIso } from "../lib/datetime";
import {
  buildRecurrenceRule,
  parseRecurrenceRule,
  type Frequency,
} from "../lib/recurrence";

export interface EventDialogValue {
  // For create: a pre-filled time range from the clicked slot.
  // For edit: the existing event (its `masterId` is used for mutations).
  event?: CalendarEvent;
  start: string; // ISO
  end: string; // ISO
}

interface Props {
  value: EventDialogValue;
  workers: Worker[];
  onClose: () => void;
  onSubmit: (input: CreateEventInput, editId?: string) => void;
  onDelete?: (id: string) => void;
}

const STATUS_LABELS: Record<EventStatus, string> = {
  scheduled: "Scheduled",
  in_progress: "In progress",
  done: "Done",
  cancelled: "Cancelled",
};

export function EventDialog({
  value,
  workers,
  onClose,
  onSubmit,
  onDelete,
}: Props) {
  const isEdit = Boolean(value.event);
  const ev = value.event;

  const [title, setTitle] = useState(ev?.title ?? "");
  const [customerName, setCustomerName] = useState(ev?.customerName ?? "");
  const [address, setAddress] = useState(ev?.address ?? "");
  const [description, setDescription] = useState(ev?.description ?? "");
  const [workerId, setWorkerId] = useState(ev?.workerId ?? "");
  const [status, setStatus] = useState<EventStatus>(ev?.status ?? "scheduled");
  const [start, setStart] = useState(isoToLocalInput(ev?.start ?? value.start));
  const [end, setEnd] = useState(isoToLocalInput(ev?.end ?? value.end));

  const initialRec = parseRecurrenceRule(ev?.recurrenceRule ?? null);
  const [frequency, setFrequency] = useState<Frequency>(initialRec.frequency);
  const [until, setUntil] = useState(initialRec.until);
  const [error, setError] = useState("");

  // Close on Escape.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Title is required");
      return;
    }
    const startIso = localInputToIso(start);
    const endIso = localInputToIso(end);
    if (new Date(endIso) <= new Date(startIso)) {
      setError("End must be after start");
      return;
    }
    const input: CreateEventInput = {
      title: title.trim(),
      description: description.trim() || undefined,
      customerName: customerName.trim() || undefined,
      address: address.trim() || undefined,
      start: startIso,
      end: endIso,
      status,
      recurrenceRule: buildRecurrenceRule({ frequency, until }),
      workerId: workerId || null,
    };
    onSubmit(input, ev?.masterId);
  };

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <h2>{isEdit ? "Edit job" : "New job"}</h2>
        {isEdit && ev?.isRecurring && (
          <p className="dialog-note">
            This is a repeating job — changes apply to the whole series.
          </p>
        )}
        <form onSubmit={handleSubmit}>
          <label>
            Title
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              autoFocus
              placeholder="e.g. AC maintenance"
            />
          </label>

          <div className="dialog-row">
            <label>
              Customer
              <input
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
              />
            </label>
            <label>
              Technician
              <select
                value={workerId}
                onChange={(e) => setWorkerId(e.target.value)}
              >
                <option value="">Unassigned</option>
                {workers.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label>
            Address
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </label>

          <div className="dialog-row">
            <label>
              Start
              <input
                type="datetime-local"
                value={start}
                onChange={(e) => setStart(e.target.value)}
              />
            </label>
            <label>
              End
              <input
                type="datetime-local"
                value={end}
                onChange={(e) => setEnd(e.target.value)}
              />
            </label>
          </div>

          <div className="dialog-row">
            <label>
              Status
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as EventStatus)}
              >
                {EVENT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Repeats
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as Frequency)}
              >
                <option value="none">Does not repeat</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </label>
          </div>

          {frequency !== "none" && (
            <label>
              Repeat until (optional)
              <input
                type="date"
                value={until}
                onChange={(e) => setUntil(e.target.value)}
              />
            </label>
          )}

          <label>
            Notes
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
            />
          </label>

          {error && <p className="dialog-error">{error}</p>}

          <div className="dialog-actions">
            {isEdit && onDelete && ev && (
              <button
                type="button"
                className="btn btn--danger"
                onClick={() => onDelete(ev.masterId)}
              >
                Delete
              </button>
            )}
            <span className="dialog-actions__spacer" />
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary">
              {isEdit ? "Save" : "Create"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
