import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import listPlugin from "@fullcalendar/list";
import interactionPlugin from "@fullcalendar/interaction";
import type { EventInput, DateSelectArg, EventApi } from "@fullcalendar/core";
import type { CalendarEvent, Worker } from "../types";

interface Props {
  events: CalendarEvent[];
  workers: Worker[];
  onRangeChange: (start: string, end: string) => void;
  onSelectSlot: (startIso: string, endIso: string) => void;
  onEventClick: (event: CalendarEvent) => void;
  onEventMove: (event: CalendarEvent, startIso: string, endIso: string) => void;
}

const FALLBACK_COLOR = "#64748b";

export function SchedulerCalendar({
  events,
  workers,
  onRangeChange,
  onSelectSlot,
  onEventClick,
  onEventMove,
}: Props) {
  const colorFor = (workerId: string | null): string => {
    const w = workers.find((x) => x.id === workerId);
    return w?.color ?? FALLBACK_COLOR;
  };

  const fcEvents: EventInput[] = events.map((e) => ({
    id: e.id,
    title: e.title,
    start: e.start,
    end: e.end,
    backgroundColor: colorFor(e.workerId),
    borderColor: colorFor(e.workerId),
    // Recurring occurrences are expanded server-side and cannot be dragged
    // individually in the MVP; edit the series via the dialog instead.
    editable: !e.isRecurring,
    extendedProps: { calendarEvent: e },
  }));

  const getEvent = (event: EventApi): CalendarEvent =>
    event.extendedProps.calendarEvent as CalendarEvent;

  return (
    <div className="calendar">
      <FullCalendar
        plugins={[dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin]}
        initialView="timeGridWeek"
        headerToolbar={{
          left: "prev,next today",
          center: "title",
          right: "dayGridMonth,timeGridWeek,timeGridDay,listWeek",
        }}
        nowIndicator
        selectable
        selectMirror
        editable
        height="100%"
        events={fcEvents}
        datesSet={(arg) =>
          onRangeChange(arg.start.toISOString(), arg.end.toISOString())
        }
        select={(arg: DateSelectArg) =>
          onSelectSlot(arg.start.toISOString(), arg.end.toISOString())
        }
        eventClick={(arg) => onEventClick(getEvent(arg.event))}
        eventDrop={(arg) => {
          const ev = getEvent(arg.event);
          if (arg.event.start && arg.event.end) {
            onEventMove(
              ev,
              arg.event.start.toISOString(),
              arg.event.end.toISOString(),
            );
          }
        }}
        eventResize={(arg) => {
          const ev = getEvent(arg.event);
          if (arg.event.start && arg.event.end) {
            onEventMove(
              ev,
              arg.event.start.toISOString(),
              arg.event.end.toISOString(),
            );
          }
        }}
      />
    </div>
  );
}
