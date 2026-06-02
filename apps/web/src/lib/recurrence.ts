// Tiny helpers to translate between the dialog's recurrence controls and an
// RRULE string. We keep this intentionally small: frequency + optional end
// date. The weekday/month-day anchor is derived by the backend from the
// event's start (DTSTART), so no BYDAY is needed for the common cases.

export type Frequency = "none" | "daily" | "weekly" | "monthly";

const FREQ_MAP: Record<Exclude<Frequency, "none">, string> = {
  daily: "DAILY",
  weekly: "WEEKLY",
  monthly: "MONTHLY",
};

export interface RecurrenceForm {
  frequency: Frequency;
  until: string; // yyyy-mm-dd or ""
}

// Build an RRULE body (no "RRULE:" prefix) from the form, or undefined for none.
export function buildRecurrenceRule(form: RecurrenceForm): string | undefined {
  if (form.frequency === "none") return undefined;
  const parts = [`FREQ=${FREQ_MAP[form.frequency]}`];
  if (form.until) {
    // Inclusive end-of-day in UTC: yyyymmddT235959Z
    const compact = form.until.replace(/-/g, "");
    parts.push(`UNTIL=${compact}T235959Z`);
  }
  return parts.join(";");
}

// Parse an existing RRULE body back into form fields.
export function parseRecurrenceRule(rule: string | null): RecurrenceForm {
  if (!rule) return { frequency: "none", until: "" };
  const freqMatch = /FREQ=(DAILY|WEEKLY|MONTHLY)/i.exec(rule);
  const untilMatch = /UNTIL=(\d{4})(\d{2})(\d{2})/i.exec(rule);
  const frequency: Frequency = freqMatch
    ? (freqMatch[1].toLowerCase() as Frequency)
    : "none";
  const until = untilMatch
    ? `${untilMatch[1]}-${untilMatch[2]}-${untilMatch[3]}`
    : "";
  return { frequency, until };
}
