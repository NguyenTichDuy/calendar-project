import type {
  CalendarEvent,
  CreateEventInput,
  CreateWorkerInput,
  Worker,
} from "../types";

// All requests go through the relative "/api" path, which Vite proxies to the
// NestJS backend in dev (see vite.config.ts) and nginx proxies in production.
const BASE = "/api";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`${res.status} ${res.statusText}: ${body}`);
  }
  // 204 No Content (e.g. DELETE) has no body.
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

// --- Workers ---------------------------------------------------------------
export const listWorkers = () => request<Worker[]>("/workers");

export const createWorker = (input: CreateWorkerInput) =>
  request<Worker>("/workers", {
    method: "POST",
    body: JSON.stringify(input),
  });

export const updateWorker = (id: string, input: Partial<CreateWorkerInput>) =>
  request<Worker>(`/workers/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });

export const deleteWorker = (id: string) =>
  request<void>(`/workers/${id}`, { method: "DELETE" });

// --- Events ----------------------------------------------------------------
export interface ListEventsParams {
  start: string;
  end: string;
  workerId?: string;
}

export const listEvents = (params: ListEventsParams) => {
  const qs = new URLSearchParams({ start: params.start, end: params.end });
  if (params.workerId) qs.set("workerId", params.workerId);
  return request<CalendarEvent[]>(`/events?${qs.toString()}`);
};

export const createEvent = (input: CreateEventInput) =>
  request<CalendarEvent>("/events", {
    method: "POST",
    body: JSON.stringify(input),
  });

export const updateEvent = (id: string, input: Partial<CreateEventInput>) =>
  request<CalendarEvent>(`/events/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });

export const deleteEvent = (id: string) =>
  request<void>(`/events/${id}`, { method: "DELETE" });
