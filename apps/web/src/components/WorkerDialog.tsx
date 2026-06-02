import { useState } from "react";
import type { CreateWorkerInput, Worker } from "../types";

interface Props {
  worker?: Worker;
  onClose: () => void;
  onSubmit: (input: CreateWorkerInput, editId?: string) => void;
  onDelete?: (id: string) => void;
}

const DEFAULT_COLORS = [
  "#2563eb",
  "#16a34a",
  "#db2777",
  "#ea580c",
  "#7c3aed",
  "#0891b2",
];

export function WorkerDialog({ worker, onClose, onSubmit, onDelete }: Props) {
  const isEdit = Boolean(worker);
  const [name, setName] = useState(worker?.name ?? "");
  const [phone, setPhone] = useState(worker?.phone ?? "");
  const [email, setEmail] = useState(worker?.email ?? "");
  const [color, setColor] = useState(worker?.color ?? DEFAULT_COLORS[0]);
  const [error, setError] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Name is required");
      return;
    }
    onSubmit(
      {
        name: name.trim(),
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
        color,
      },
      worker?.id,
    );
  };

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div
        className="dialog dialog--narrow"
        onClick={(e) => e.stopPropagation()}
      >
        <h2>{isEdit ? "Edit technician" : "Add technician"}</h2>
        <form onSubmit={handleSubmit}>
          <label>
            Name
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
          </label>
          <div className="dialog-row">
            <label>
              Phone
              <input value={phone} onChange={(e) => setPhone(e.target.value)} />
            </label>
            <label>
              Email
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
          </div>
          <label>
            Color
            <div className="color-swatches">
              {DEFAULT_COLORS.map((c) => (
                <button
                  type="button"
                  key={c}
                  className={
                    "color-swatch" +
                    (c === color ? " color-swatch--active" : "")
                  }
                  style={{ background: c }}
                  onClick={() => setColor(c)}
                  aria-label={`color ${c}`}
                />
              ))}
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
              />
            </div>
          </label>

          {error && <p className="dialog-error">{error}</p>}

          <div className="dialog-actions">
            {isEdit && onDelete && worker && (
              <button
                type="button"
                className="btn btn--danger"
                onClick={() => onDelete(worker.id)}
              >
                Delete
              </button>
            )}
            <span className="dialog-actions__spacer" />
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary">
              {isEdit ? "Save" : "Add"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
