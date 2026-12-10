import type {
  TimetableDraft,
  TimetableEntry,
  TimetableException,
  ValidationIssue,
  Weekday,
} from "./types";
export const weekdays: { value: Weekday; label: string; short: string }[] = [
  { value: 1, label: "Monday", short: "Mon" },
  { value: 2, label: "Tuesday", short: "Tue" },
  { value: 3, label: "Wednesday", short: "Wed" },
  { value: 4, label: "Thursday", short: "Thu" },
  { value: 5, label: "Friday", short: "Fri" },
  { value: 6, label: "Saturday", short: "Sat" },
  { value: 7, label: "Sunday", short: "Sun" },
];
export const sessionLabels = {
  lecture: "Lecture",
  laboratory: "Laboratory",
  tutorial: "Tutorial",
  seminar: "Seminar",
  break: "Break",
  free: "Free period",
  other: "Other",
};
export const minutes = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};
export const timeString = (value: number) =>
  `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
export const emptyDraft = (): TimetableDraft => ({
  name: "",
  effectiveFrom: "",
  entries: [],
  exceptions: [],
  source: "manual",
});
export function newEntry(
  day: Weekday,
  type: TimetableEntry["sessionType"] = "lecture",
): TimetableEntry {
  return {
    id: crypto.randomUUID(),
    weekday: day,
    period: null,
    subject: {
      id: crypto.randomUUID(),
      name: type === "break" ? "Break" : "",
      color: "lavender",
    },
    faculty: "",
    room: "",
    startTime: "",
    endTime: "",
    sessionType: type,
  };
}
export function validateEntries(entries: TimetableEntry[]): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const e of entries) {
    const add = (
      field: keyof TimetableEntry,
      message: string,
      severity: "error" | "warning" = "error",
    ) => issues.push({ entryId: e.id, field, message, severity });
    if (!e.subject.name.trim())
      add("subject", "Add a subject or session name.");
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(e.startTime))
      add("startTime", "Choose a valid start time.");
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(e.endTime))
      add("endTime", "Choose a valid end time.");
    if (minutes(e.endTime) <= minutes(e.startTime))
      add("endTime", "End time must be after start time on the same day.");
    if (e.period === null)
      add(
        "period",
        "Period number is missing. Please check the timing.",
        "warning",
      );
    else if (!Number.isInteger(e.period) || e.period < 1)
      add("period", "Period number must be a positive whole number.");
    if (e.confidence !== undefined && e.confidence < 0.8)
      add("subject", "Please check this low-confidence reading.", "warning");
    if (
      entries.some(
        (other) =>
          other.id !== e.id &&
          other.weekday === e.weekday &&
          minutes(other.startTime) < minutes(e.endTime) &&
          minutes(e.startTime) < minutes(other.endTime),
      )
    )
      add(
        "startTime",
        "This session overlaps another session on the same day.",
      );
  }
  return issues;
}
export function dateInZone(now: Date, timezone?: string) {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
  } catch {
    return new Intl.DateTimeFormat("en-CA", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
  }
}
export function weekdayOf(date: string): Weekday {
  return (new Date(`${date}T12:00:00Z`).getUTCDay() || 7) as Weekday;
}
export function addDays(date: string, n: number) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function scheduleForDate(
  entries: TimetableEntry[],
  exceptions: TimetableException[],
  date: string,
) {
  const relevant = exceptions.filter((e) => e.date === date);
  if (relevant.some((e) => e.kind === "holiday")) return [];
  const result = entries
    .filter((e) => e.weekday === weekdayOf(date))
    .map((e) => {
      const change = relevant.find(
        (x) => x.entryId === e.id && x.kind !== "holiday",
      );
      if (change?.kind === "replacement" && change.replacement)
        return { ...change.replacement, status: "replacement" as const };
      return change?.kind === "cancellation"
        ? { ...e, status: "cancelled" as const }
        : e;
    });
  return result.sort((a, b) => a.startTime.localeCompare(b.startTime));
}
