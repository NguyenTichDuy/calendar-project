export type EventStatus = "scheduled" | "in_progress" | "done" | "cancelled";

export const EVENT_STATUSES: EventStatus[] = [
  "scheduled",
  "in_progress",
  "done",
  "cancelled",
];

export interface Worker {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  color: string;
  active: boolean;
}

// One calendar entry. Recurring series are expanded server-side into multiple
// occurrences that share a `masterId`.
export interface CalendarEvent {
  id: string;
  masterId: string;
  title: string;
  description: string | null;
  customerName: string | null;
  address: string | null;
  start: string;
  end: string;
  status: EventStatus;
  recurrenceRule: string | null;
  workerId: string | null;
  isRecurring: boolean;
}

export interface CreateWorkerInput {
  name: string;
  email?: string;
  phone?: string;
  color?: string;
  active?: boolean;
}

export interface CreateEventInput {
  title: string;
  description?: string;
  customerName?: string;
  address?: string;
  start: string;
  end: string;
  status?: EventStatus;
  recurrenceRule?: string;
  workerId?: string | null;
}
