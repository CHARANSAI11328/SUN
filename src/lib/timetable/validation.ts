import { minutes, validateEntries, weekdayOf } from "./logic";
import type {
  SessionType,
  SubjectColor,
  TimetableDraft,
  TimetableEntry,
  TimetableException,
  ValidationIssue,
  Weekday,
} from "./types";

export const TIMETABLE_IMAGE_MAX_BYTES = 10 * 1024 * 1024;

const SESSION_TYPES = new Set<SessionType>([
  "lecture",
  "laboratory",
  "tutorial",
  "seminar",
  "break",
  "free",
  "other",
]);

const SUBJECT_COLORS: SubjectColor[] = [
  "lavender",
  "sage",
  "blush",
  "sunshine",
];

const SUBJECT_COLOR_SET = new Set<SubjectColor>(SUBJECT_COLORS);

export function deterministicSubjectColor(name: string): SubjectColor {
  const clean = name.trim().toLowerCase();
  let hash = 0;
  for (let i = 0; i < clean.length; i++) {
    hash = (hash * 31 + clean.charCodeAt(i)) >>> 0;
  }
  return SUBJECT_COLORS[hash % SUBJECT_COLORS.length];
}

export function normalizeHHMM(value: string | null | undefined): string {
  if (!value) return "";
  const match = /^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/.exec(value.trim());
  return match ? `${match[1]}:${match[2]}` : "";
}

export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function detectTimetableImageExt(
  bytes: Uint8Array,
): { ext: "jpg" | "png" | "webp"; mime: string } | null {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ext: "jpg", mime: "image/jpeg" };
  }
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { ext: "png", mime: "image/png" };
  }
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { ext: "webp", mime: "image/webp" };
  }
  return null;
}

export function sanitizeDraft(raw: TimetableDraft): TimetableDraft {
  const entries: TimetableEntry[] = (raw.entries ?? []).map((e) => ({
    id: String(e.id || crypto.randomUUID()),
    weekday: (Number(e.weekday) >= 1 && Number(e.weekday) <= 7
      ? Number(e.weekday)
      : 1) as Weekday,
    period:
      e.period === null || e.period === undefined
        ? null
        : Number.isInteger(Number(e.period))
          ? Number(e.period)
          : null,
    subject: {
      id: String(e.subject?.id || crypto.randomUUID()),
      name: String(e.subject?.name ?? "").trim().slice(0, 120),
      ...(e.subject?.code
        ? { code: String(e.subject.code).trim().slice(0, 30) }
        : {}),
      color: SUBJECT_COLOR_SET.has(e.subject?.color)
        ? e.subject.color
        : deterministicSubjectColor(String(e.subject?.name ?? "")),
    },
    faculty: String(e.faculty ?? "").trim().slice(0, 100),
    room: String(e.room ?? "").trim().slice(0, 60),
    startTime: normalizeHHMM(e.startTime),
    endTime: normalizeHHMM(e.endTime),
    sessionType: SESSION_TYPES.has(e.sessionType) ? e.sessionType : "lecture",
    ...(e.notes ? { notes: String(e.notes).trim().slice(0, 500) } : {}),
    ...(typeof e.confidence === "number" &&
    e.confidence >= 0 &&
    e.confidence <= 1
      ? { confidence: e.confidence }
      : {}),
    ...(e.status ? { status: e.status } : {}),
  }));

  const exceptions: TimetableException[] = (raw.exceptions ?? []).map((ex) => ({
    id: String(ex.id || crypto.randomUUID()),
    date: String(ex.date ?? "").trim(),
    kind:
      ex.kind === "holiday" ||
      ex.kind === "cancellation" ||
      ex.kind === "replacement"
        ? ex.kind
        : "holiday",
    ...(ex.entryId ? { entryId: String(ex.entryId) } : {}),
    ...(ex.replacement
      ? {
          replacement: sanitizeDraft({
            name: "r",
            effectiveFrom: "",
            entries: [ex.replacement],
            exceptions: [],
            source: "manual",
          }).entries[0],
        }
      : {}),
    note: String(ex.note ?? "").trim().slice(0, 200),
  }));

  return {
    ...(raw.id ? { id: String(raw.id) } : {}),
    name: String(raw.name ?? "").trim().slice(0, 120),
    effectiveFrom: String(raw.effectiveFrom ?? "").trim(),
    entries,
    exceptions,
    source: raw.source === "image" ? "image" : "manual",
  };
}

export function validateTimetableDraft(
  draft: TimetableDraft,
  mode: "draft" | "confirm",
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (mode === "confirm" && !draft.name.trim()) {
    issues.push({
      severity: "error",
      message: "Give this timetable a title before confirming.",
    });
  }

  if (draft.effectiveFrom && !isIsoDate(draft.effectiveFrom)) {
    issues.push({
      severity: "error",
      message: "Choose a valid effective start date (YYYY-MM-DD).",
    });
  }

  if (mode === "confirm" && draft.entries.length === 0) {
    issues.push({
      severity: "error",
      message: "Add at least one class or session before confirming.",
    });
  }

  issues.push(...validateEntries(draft.entries));

  const entryMap = new Map(draft.entries.map((e) => [e.id, e]));
  const seenKeys = new Set<string>();

  for (const ex of draft.exceptions) {
    if (!isIsoDate(ex.date)) {
      issues.push({
        severity: "error",
        message: "Schedule exception requires a valid calendar date.",
      });
      continue;
    }

    const key =
      ex.kind === "holiday" ? `${ex.date}:holiday` : `${ex.date}:${ex.entryId}`;
    if (seenKeys.has(key)) {
      issues.push({
        severity: "error",
        message: `Duplicate schedule exception on ${ex.date}.`,
      });
    }
    seenKeys.add(key);

    if (ex.kind !== "holiday") {
      const target = ex.entryId ? entryMap.get(ex.entryId) : undefined;
      if (!target) {
        issues.push({
          severity: "error",
          message: `Exception on ${ex.date} references a missing timetable entry.`,
        });
      } else if (target.weekday !== weekdayOf(ex.date)) {
        issues.push({
          severity: "error",
          message: `Exception on ${ex.date} does not match the target class weekday.`,
        });
      }
    }

    if (ex.kind === "replacement") {
      if (!ex.replacement) {
        issues.push({
          severity: "error",
          message: `Replacement exception on ${ex.date} is missing replacement class details.`,
        });
      } else {
        if (!ex.replacement.subject.name.trim()) {
          issues.push({
            severity: "error",
            message: `Replacement class on ${ex.date} needs a subject name.`,
          });
        }
        if (
          !ex.replacement.startTime ||
          !ex.replacement.endTime ||
          minutes(ex.replacement.endTime) <= minutes(ex.replacement.startTime)
        ) {
          issues.push({
            severity: "error",
            message: `Replacement class on ${ex.date} must have a valid same-day time range.`,
          });
        }
      }
    }
  }

  return issues;
}
