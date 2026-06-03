import { useEffect, useMemo, useState } from "react";
import {
  QueryClient,
  QueryClientProvider,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  createEvent,
  createWorker,
  deleteEvent,
  deleteWorker,
  listEvents,
  listWorkers,
  updateEvent,
  updateWorker,
} from "./api/client";
import type {
  CalendarEvent,
  CreateEventInput,
  CreateWorkerInput,
  Worker,
} from "./types";
import { SchedulerCalendar } from "./components/SchedulerCalendar";
import { EventDialog, type EventDialogValue } from "./components/EventDialog";
import { WorkerDialog } from "./components/WorkerDialog";
import { UNASSIGNED_KEY, WorkerSidebar } from "./components/WorkerSidebar";
import { MapView } from "./components/MapView";
import "./App.css";

const queryClient = new QueryClient();

type View = "calendar" | "map";

// Local-time day bounds for a "yyyy-MM-dd" value, as ISO strings.
function dayRange(date: string): { start: string; end: string } {
  const start = new Date(`${date}T00:00:00`);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { start: start.toISOString(), end: end.toISOString() };
}

const todayInput = () => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

function Scheduler() {
  const qc = useQueryClient();
  const [range, setRange] = useState<{ start: string; end: string } | null>(
    null,
  );
  const [visible, setVisible] = useState<Set<string>>(new Set());
  const [visibleInit, setVisibleInit] = useState(false);

  const [eventDialog, setEventDialog] = useState<EventDialogValue | null>(null);
  const [workerDialog, setWorkerDialog] = useState<{ worker?: Worker } | null>(
    null,
  );

  const [view, setView] = useState<View>("calendar");
  const [mapDate, setMapDate] = useState<string>(todayInput);

  // In map view, scope the events query to the selected day. The calendar
  // view drives `range` itself via FullCalendar's datesSet.
  useEffect(() => {
    if (view === "map") setRange(dayRange(mapDate));
  }, [view, mapDate]);

  const workersQuery = useQuery({
    queryKey: ["workers"],
    queryFn: listWorkers,
  });
  const workers = useMemo(() => workersQuery.data ?? [], [workersQuery.data]);

  const eventsQuery = useQuery({
    queryKey: ["events", range?.start, range?.end],
    queryFn: () => listEvents(range!),
    enabled: range !== null,
  });

  // Once workers load, show all of them (plus unassigned) by default.
  useEffect(() => {
    if (!visibleInit && workers.length > 0) {
      setVisible(new Set([...workers.map((w) => w.id), UNASSIGNED_KEY]));
      setVisibleInit(true);
    }
  }, [workers, visibleInit]);

  const invalidateEvents = () => qc.invalidateQueries({ queryKey: ["events"] });
  const invalidateWorkers = () =>
    qc.invalidateQueries({ queryKey: ["workers"] });

  const createEventMut = useMutation({
    mutationFn: createEvent,
    onSuccess: invalidateEvents,
  });
  const updateEventMut = useMutation({
    mutationFn: (v: { id: string; input: Partial<CreateEventInput> }) =>
      updateEvent(v.id, v.input),
    onSuccess: invalidateEvents,
  });
  const deleteEventMut = useMutation({
    mutationFn: deleteEvent,
    onSuccess: invalidateEvents,
  });

  const createWorkerMut = useMutation({
    mutationFn: createWorker,
    onSuccess: (w) => {
      invalidateWorkers();
      setVisible((prev) => new Set(prev).add(w.id));
    },
  });
  const updateWorkerMut = useMutation({
    mutationFn: (v: { id: string; input: Partial<CreateWorkerInput> }) =>
      updateWorker(v.id, v.input),
    onSuccess: () => {
      invalidateWorkers();
      invalidateEvents();
    },
  });
  const deleteWorkerMut = useMutation({
    mutationFn: deleteWorker,
    onSuccess: () => {
      invalidateWorkers();
      invalidateEvents();
    },
  });

  const visibleEvents = useMemo(
    () =>
      (eventsQuery.data ?? []).filter((e) =>
        visible.has(e.workerId ?? UNASSIGNED_KEY),
      ),
    [eventsQuery.data, visible],
  );

  const toggleVisible = (key: string) =>
    setVisible((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const handleEventSubmit = (input: CreateEventInput, editId?: string) => {
    if (editId) updateEventMut.mutate({ id: editId, input });
    else createEventMut.mutate(input);
    setEventDialog(null);
  };

  const handleEventMove = (
    event: CalendarEvent,
    startIso: string,
    endIso: string,
  ) => {
    updateEventMut.mutate({
      id: event.masterId,
      input: { start: startIso, end: endIso },
    });
  };

  const handleWorkerSubmit = (input: CreateWorkerInput, editId?: string) => {
    if (editId) updateWorkerMut.mutate({ id: editId, input });
    else createWorkerMut.mutate(input);
    setWorkerDialog(null);
  };

  return (
    <div className="layout">
      <WorkerSidebar
        workers={workers}
        visible={visible}
        onToggle={toggleVisible}
        onAdd={() => setWorkerDialog({})}
        onEdit={(worker) => setWorkerDialog({ worker })}
      />

      <main className="main">
        <header className="topbar">
          <h1>AC Service Scheduler</h1>
          <nav className="tabs">
            <button
              className={view === "calendar" ? "active" : ""}
              onClick={() => setView("calendar")}
            >
              Lịch
            </button>
            <button
              className={view === "map" ? "active" : ""}
              onClick={() => setView("map")}
            >
              Bản đồ
            </button>
          </nav>
          {view === "map" && (
            <input
              type="date"
              className="topbar__date"
              value={mapDate}
              onChange={(e) => e.target.value && setMapDate(e.target.value)}
            />
          )}
          {eventsQuery.isError && (
            <span className="topbar__error">Failed to load events</span>
          )}
        </header>
        {view === "calendar" ? (
          <SchedulerCalendar
            events={visibleEvents}
            workers={workers}
            onRangeChange={(start, end) => {
              setRange((prev) =>
                prev?.start === start && prev?.end === end
                  ? prev
                  : { start, end },
              );
            }}
            onSelectSlot={(start, end) => setEventDialog({ start, end })}
            onEventClick={(event) =>
              setEventDialog({ event, start: event.start, end: event.end })
            }
            onEventMove={handleEventMove}
          />
        ) : (
          <MapView
            events={visibleEvents}
            workers={workers}
            visible={visible}
            date={mapDate}
            onApply={(updates) =>
              updates.forEach((u) =>
                updateEventMut.mutate({
                  id: u.id,
                  input: { start: u.start, end: u.end },
                }),
              )
            }
          />
        )}
      </main>

      {eventDialog && (
        <EventDialog
          value={eventDialog}
          workers={workers}
          onClose={() => setEventDialog(null)}
          onSubmit={handleEventSubmit}
          onDelete={(id) => {
            deleteEventMut.mutate(id);
            setEventDialog(null);
          }}
        />
      )}

      {workerDialog && (
        <WorkerDialog
          worker={workerDialog.worker}
          onClose={() => setWorkerDialog(null)}
          onSubmit={handleWorkerSubmit}
          onDelete={(id) => {
            deleteWorkerMut.mutate(id);
            setWorkerDialog(null);
          }}
        />
      )}
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Scheduler />
    </QueryClientProvider>
  );
}

export default App;
