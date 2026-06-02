import type { Worker } from "../types";

interface Props {
  workers: Worker[];
  // Set of worker ids currently visible on the calendar. Unassigned jobs are
  // toggled via the special "unassigned" key.
  visible: Set<string>;
  onToggle: (key: string) => void;
  onAdd: () => void;
  onEdit: (worker: Worker) => void;
}

export const UNASSIGNED_KEY = "unassigned";

export function WorkerSidebar({
  workers,
  visible,
  onToggle,
  onAdd,
  onEdit,
}: Props) {
  return (
    <aside className="sidebar">
      <div className="sidebar__header">
        <h2>Technicians</h2>
        <button className="btn btn--small" onClick={onAdd}>
          + Add
        </button>
      </div>

      <ul className="worker-list">
        {workers.map((w) => (
          <li key={w.id} className="worker-row">
            <label className="worker-row__main">
              <input
                type="checkbox"
                checked={visible.has(w.id)}
                onChange={() => onToggle(w.id)}
              />
              <span
                className="worker-dot"
                style={{ background: w.color }}
                aria-hidden
              />
              <span className="worker-name">{w.name}</span>
            </label>
            <button
              className="worker-row__edit"
              onClick={() => onEdit(w)}
              aria-label={`Edit ${w.name}`}
            >
              ✎
            </button>
          </li>
        ))}

        <li className="worker-row">
          <label className="worker-row__main">
            <input
              type="checkbox"
              checked={visible.has(UNASSIGNED_KEY)}
              onChange={() => onToggle(UNASSIGNED_KEY)}
            />
            <span className="worker-dot worker-dot--unassigned" aria-hidden />
            <span className="worker-name">Unassigned</span>
          </label>
        </li>
      </ul>
    </aside>
  );
}
