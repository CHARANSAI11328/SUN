import { deterministicSubjectColor } from "./validation";
import type {
  SessionType,
  Subject,
  TimetableDraft,
  TimetableEntry,
  ValidationIssue,
  Weekday,
} from "./types";

export interface OCRBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface OCRLineInput {
  text: string;
  confidence: number; // 0..1
  bbox?: OCRBox;
  words?: Array<{
    text: string;
    confidence: number;
    bbox: OCRBox;
  }>;
}

const WEEKDAY_PATTERNS: Array<{ day: Weekday; regex: RegExp }> = [
  { day: 1, regex: /\b(mon|monday)\b/i },
  { day: 2, regex: /\b(tue|tues|tuesday)\b/i },
  { day: 3, regex: /\b(wed|wednesday)\b/i },
  { day: 4, regex: /\b(thu|thur|thurs|thursday)\b/i },
  { day: 5, regex: /\b(fri|friday)\b/i },
  { day: 6, regex: /\b(sat|saturday)\b/i },
  { day: 7, regex: /\b(sun|sunday)\b/i },
];

const TIME_RANGE_REGEX =
  /\b(\d{1,2})[:.](\d{2})\s*(am|pm)?\s*(?:-|–|—|to)\s*(\d{1,2})[:.](\d{2})\s*(am|pm)?\b/i;

const PERIOD_REGEX = /\b(?:p|period)\s*[-:.]?\s*(\d{1,2})\b/i;

const ROOM_REGEX = /\b(?:room|rm|hall|lab)\s*[-:.]?\s*([A-Z0-9-]{1,12})\b/i;

function to24Hour(hourRaw: number, minRaw: number, meridiem?: string): string {
  if (minRaw < 0 || minRaw > 59 || hourRaw < 0 || hourRaw > 23) return "";
  let h = hourRaw;
  if (meridiem) {
    const m = meridiem.toLowerCase();
    if (m === "pm" && h < 12) h += 12;
    if (m === "am" && h === 12) h = 0;
  }
  if (h < 0 || h > 23) return "";
  return `${String(h).padStart(2, "0")}:${String(minRaw).padStart(2, "0")}`;
}

export function extractTimeRange(text: string): {
  startTime: string;
  endTime: string;
  matched: string;
} | null {
  const m = TIME_RANGE_REGEX.exec(text);
  if (!m) return null;
  let sh = Number(m[1]);
  const sm = Number(m[2]);
  const sMer = m[3];
  let eh = Number(m[4]);
  const em = Number(m[5]);
  const eMer = m[6];

  // If neither has AM/PM and college hours look like 01:00-04:59 after 12:00
  if (!sMer && !eMer) {
    if (sh >= 1 && sh <= 6 && eh >= 1 && eh <= 7) {
      sh += 12;
      eh += 12;
    } else if (sh >= 8 && sh <= 12 && eh >= 1 && eh <= 6) {
      eh += 12;
    }
  } else if (!sMer && eMer?.toLowerCase() === "pm" && sh >= 1 && sh <= 11) {
    if (sh <= eh) sh += 12;
  }

  const startTime = to24Hour(sh, sm, sMer);
  const endTime = to24Hour(eh, em, eMer);
  if (!startTime || !endTime) return null;
  if (endTime <= startTime) return null;
  return { startTime, endTime, matched: m[0] };
}

export function detectSessionType(text: string): SessionType {
  const lower = text.toLowerCase();
  if (/\b(lunch|break|recess)\b/.test(lower)) return "break";
  if (/\b(free|library|self\s*study)\b/.test(lower)) return "free";
  if (/\b(lab|laboratory|practical|workshop)\b/.test(lower)) return "laboratory";
  if (/\b(tutorial|tut)\b/.test(lower)) return "tutorial";
  if (/\b(seminar)\b/.test(lower)) return "seminar";
  return "lecture";
}

function detectWeekday(text: string): Weekday | null {
  for (const p of WEEKDAY_PATTERNS) {
    if (p.regex.test(text)) return p.day;
  }
  return null;
}

function cleanSubjectLabel(raw: string): string {
  return raw
    .replace(TIME_RANGE_REGEX, " ")
    .replace(PERIOD_REGEX, " ")
    .replace(ROOM_REGEX, " ")
    .replace(/[|[\]{}]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim()
    .slice(0, 120);
}

export function parseTimetableFromOCR(
  lines: OCRLineInput[],
  rawText: string,
): { draft: TimetableDraft; issues: ValidationIssue[] } {
  const safeLines = lines
    .map((l) => ({
      ...l,
      text: String(l.text ?? "").trim(),
      confidence:
        typeof l.confidence === "number"
          ? Math.max(0, Math.min(1, l.confidence))
          : 0.7,
    }))
    .filter((l) => l.text.length > 0);

  const subjectCache = new Map<string, Subject>();
  const getOrCreateSubject = (name: string): Subject => {
    const key = name.trim().toLowerCase();
    const existing = subjectCache.get(key);
    if (existing) return existing;
    const created: Subject = {
      id: crypto.randomUUID(),
      name: name.trim().slice(0, 120),
      color: deterministicSubjectColor(name),
    };
    subjectCache.set(key, created);
    return created;
  };

  const entries: TimetableEntry[] = [];
  const issues: ValidationIssue[] = [];

  // Attempt 1: Check for horizontal weekday column header (Mon Tue Wed Thu Fri Sat)
  const weekdayColumns: Array<{ day: Weekday; centerX: number }> = [];
  for (const line of safeLines.slice(0, 8)) {
    if (line.words && line.words.length > 0) {
      for (const w of line.words) {
        const day = detectWeekday(w.text);
        if (day && !weekdayColumns.some((c) => c.day === day)) {
          weekdayColumns.push({
            day,
            centerX: (w.bbox.x0 + w.bbox.x1) / 2,
          });
        }
      }
      if (weekdayColumns.length >= 2) break;
      weekdayColumns.length = 0;
    }
  }

  // Fallback: weekday headers emitted as separate lines in the top header band
  if (weekdayColumns.length < 2) {
    weekdayColumns.length = 0;
    for (const line of safeLines.slice(0, 12)) {
      if (!line.bbox) continue;
      const day = detectWeekday(line.text);
      if (day && !weekdayColumns.some((c) => c.day === day)) {
        weekdayColumns.push({
          day,
          centerX: (line.bbox.x0 + line.bbox.x1) / 2,
        });
      }
    }
  }

  if (weekdayColumns.length >= 2) {
    // Group lines into y-bands so separate cell lines on the same row are handled too
    type RowCell = { text: string; confidence: number; centerX: number };
    const rowGroups: Array<{ y: number; range: ReturnType<typeof extractTimeRange>; period: number | null; cells: RowCell[] }> = [];

    for (const line of safeLines) {
      const range = extractTimeRange(line.text);
      const periodMatch = PERIOD_REGEX.exec(line.text);
      const period = periodMatch ? Number(periodMatch[1]) : null;

      if (line.words && line.words.length > 0 && (range || period)) {
        const cells: RowCell[] = [];
        for (const w of line.words) {
          if (TIME_RANGE_REGEX.test(w.text) || /^\d{1,2}[:.]\d{2}$/.test(w.text)) continue;
          cells.push({
            text: w.text,
            confidence: w.confidence,
            centerX: (w.bbox.x0 + w.bbox.x1) / 2,
          });
        }
        rowGroups.push({
          y: line.bbox ? (line.bbox.y0 + line.bbox.y1) / 2 : rowGroups.length * 40,
          range,
          period,
          cells,
        });
      } else if (line.bbox) {
        if (detectWeekday(line.text) && !range && !period) continue;
        const cy = (line.bbox.y0 + line.bbox.y1) / 2;
        let group = rowGroups.find((g) => Math.abs(g.y - cy) <= 18);
        if (!group) {
          group = { y: cy, range: null, period: null, cells: [] };
          rowGroups.push(group);
        }
        if (range && !group.range) group.range = range;
        if (period && !group.period) group.period = period;
        if (!TIME_RANGE_REGEX.test(line.text.trim()) && !/^\d{1,2}[:.]\d{2}$/.test(line.text.trim())) {
          group.cells.push({
            text: line.text,
            confidence: line.confidence,
            centerX: (line.bbox.x0 + line.bbox.x1) / 2,
          });
        }
      }
    }

    for (const group of rowGroups) {
      if (!group.range && !group.period) continue;
      const byDay = new Map<Weekday, { tokens: string[]; confSum: number; count: number }>();
      for (const cell of group.cells) {
        let nearest = weekdayColumns[0];
        let bestDist = Math.abs(cell.centerX - nearest.centerX);
        for (const col of weekdayColumns) {
          const dist = Math.abs(cell.centerX - col.centerX);
          if (dist < bestDist) {
            bestDist = dist;
            nearest = col;
          }
        }
        if (bestDist > 260) continue;
        const bucket = byDay.get(nearest.day) ?? {
          tokens: [],
          confSum: 0,
          count: 0,
        };
        bucket.tokens.push(cell.text);
        bucket.confSum += cell.confidence;
        bucket.count += 1;
        byDay.set(nearest.day, bucket);
      }

      for (const [day, bucket] of byDay.entries()) {
        const rawCell = bucket.tokens.join(" ").trim();
        const sessionType = detectSessionType(rawCell);
        const roomMatch = ROOM_REGEX.exec(rawCell);
        const subjectName =
          sessionType === "break"
            ? "Break"
            : sessionType === "free"
              ? "Free period"
              : cleanSubjectLabel(rawCell);
        if (!subjectName) continue;
        const conf = bucket.count > 0 ? bucket.confSum / bucket.count : 0.7;
        const entry: TimetableEntry = {
          id: crypto.randomUUID(),
          weekday: day,
          period: group.period,
          subject: getOrCreateSubject(subjectName),
          faculty: "",
          room: roomMatch ? roomMatch[1] : "",
          startTime: group.range ? group.range.startTime : "",
          endTime: group.range ? group.range.endTime : "",
          sessionType,
          confidence: Number(conf.toFixed(2)),
          status: "scheduled",
        };
        entries.push(entry);
      }
    }
  }

  // Attempt 2: Line-by-line / weekday-row parsing
  if (entries.length === 0) {
    let currentDay: Weekday | null = null;
    const textLines =
      safeLines.length > 0
        ? safeLines
        : rawText
            .split(/\r?\n/)
            .map((t) => ({ text: t.trim(), confidence: 0.7 }))
            .filter((l) => l.text.length > 0);

    for (const line of textLines) {
      const explicitDay = detectWeekday(line.text);
      if (explicitDay) currentDay = explicitDay;

      const range = extractTimeRange(line.text);
      const periodMatch = PERIOD_REGEX.exec(line.text);
      const period = periodMatch ? Number(periodMatch[1]) : null;

      if (!currentDay) continue;
      if (!range && !period) continue;

      const withoutDay = line.text.replace(
        /\b(mon|monday|tue|tues|tuesday|wed|wednesday|thu|thur|thurs|thursday|fri|friday|sat|saturday|sun|sunday)\b[:\s-]*/gi,
        " ",
      );
      const sessionType = detectSessionType(withoutDay);
      const roomMatch = ROOM_REGEX.exec(withoutDay);
      const subjectName =
        sessionType === "break"
          ? "Break"
          : sessionType === "free"
            ? "Free period"
            : cleanSubjectLabel(withoutDay);

      if (!subjectName) continue;

      entries.push({
        id: crypto.randomUUID(),
        weekday: currentDay,
        period,
        subject: getOrCreateSubject(subjectName),
        faculty: "",
        room: roomMatch ? roomMatch[1] : "",
        startTime: range ? range.startTime : "",
        endTime: range ? range.endTime : "",
        sessionType,
        confidence: Number(line.confidence.toFixed(2)),
        status: "scheduled",
      });
    }
  }

  if (entries.length === 0) {
    issues.push({
      severity: "warning",
      message:
        "No structured classes could be matched automatically. Add classes manually or upload a clearer timetable photo.",
    });
  } else {
    for (const e of entries) {
      if (!e.startTime || !e.endTime) {
        issues.push({
          entryId: e.id,
          field: "startTime",
          severity: "warning",
          message: `Supply actual start and end times for ${e.subject.name}.`,
        });
      }
      if (e.confidence !== undefined && e.confidence < 0.8) {
        issues.push({
          entryId: e.id,
          field: "subject",
          severity: "warning",
          message: `Low OCR confidence (${Math.round(e.confidence * 100)}%) for ${e.subject.name}. Please verify.`,
        });
      }
    }
  }

  return {
    draft: {
      name: "",
      effectiveFrom: "",
      entries,
      exceptions: [],
      source: "image",
    },
    issues,
  };
}
