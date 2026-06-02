// Helpers to bridge ISO strings (API) and <input type="datetime-local"> values
// (local wall-clock, no timezone suffix).

// ISO -> "yyyy-MM-ddTHH:mm" in the browser's local timezone.
export function isoToLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
    `T${pad(d.getHours())}:${pad(d.getMinutes())}`
  );
}

// Local input value -> ISO string (UTC).
export function localInputToIso(local: string): string {
  return new Date(local).toISOString();
}
