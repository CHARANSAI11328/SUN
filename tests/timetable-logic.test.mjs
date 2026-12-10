import assert from "node:assert/strict";
import test from "node:test";
import { addDays, dateInZone, scheduleForDate, validateEntries, weekdayOf } from "../src/lib/timetable/logic.ts";
import { parseTimetableFromOCR } from "../src/lib/timetable/parser.ts";
import {
  detectTimetableImageExt,
  deterministicSubjectColor,
  sanitizeDraft,
  validateTimetableDraft,
} from "../src/lib/timetable/validation.ts";
const entry = { id: "unit-entry", weekday: 1, period: 1, subject: { id: "unit-subject", name: "Unit-test subject", color: "sage" }, faculty: "", room: "", startTime: "09:00", endTime: "10:00", sessionType: "lecture" };
test("invalid times, missing subjects and conflicting sessions block confirmation", () => {
  assert.equal(validateEntries([entry]).length, 0);
  assert.ok(validateEntries([{ ...entry, endTime: "08:00" }]).some(i => i.severity === "error"));
  assert.ok(validateEntries([{ ...entry, startTime: "25:10" }]).some(i => i.field === "startTime"));
  assert.ok(validateEntries([{ ...entry, subject: { ...entry.subject, name: " " } }]).some(i => i.field === "subject"));
  assert.ok(validateEntries([entry, { ...entry, id: "overlap", startTime: "09:30" }]).some(i => i.message.includes("overlaps")));
  assert.equal(validateEntries([entry, { ...entry, id: "adjacent", startTime: "10:00", endTime: "11:00" }]).length, 0);
});
test("low-confidence and missing-period issues are visible warnings", () => {
  const issues = validateEntries([{ ...entry, confidence: 0.4, period: null }]);
  assert.equal(issues.length, 2); assert.ok(issues.every(i => i.severity === "warning"));
});
test("holiday, cancellation and replacement are date-specific and preserve the source", () => {
  const date = "2026-12-07";
  assert.equal(scheduleForDate([entry], [{ id: "holiday", date, kind: "holiday", note: "" }], date).length, 0);
  assert.equal(scheduleForDate([entry], [{ id: "cancel", date, kind: "cancellation", entryId: entry.id, note: "" }], date)[0].status, "cancelled");
  const replacement = { ...entry, id: "replacement", startTime: "11:00", endTime: "12:00" };
  assert.equal(scheduleForDate([entry], [{ id: "replace", date, kind: "replacement", entryId: entry.id, replacement, note: "" }], date)[0].status, "replacement");
  assert.equal(scheduleForDate([entry], [{ id: "holiday", date, kind: "holiday", note: "" }], "2026-12-14").length, 1);
  assert.equal(entry.status, undefined);
});
test("calendar arithmetic respects week and year boundaries and academic timezone", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(weekdayOf("2026-12-13"), 7);
  assert.equal(dateInZone(new Date("2026-12-09T20:00:00Z"), "Asia/Kolkata"), "2026-12-10");
});
test("OCR parser handles vertical weekday rows, time ranges, labs, and breaks", () => {
  const result = parseTimetableFromOCR(
    [
      { text: "Monday 09:00-10:00 Data Structures", confidence: 0.92, bbox: { x0: 10, y0: 20, x1: 300, y1: 40 } },
      { text: "Monday 10:00-12:00 Physics Lab", confidence: 0.88, bbox: { x0: 10, y0: 50, x1: 300, y1: 70 } },
      { text: "Tuesday 12:00-13:00 Lunch Break", confidence: 0.95, bbox: { x0: 10, y0: 80, x1: 300, y1: 100 } },
    ],
    "Monday 09:00-10:00 Data Structures\nMonday 10:00-12:00 Physics Lab\nTuesday 12:00-13:00 Lunch Break",
  );
  assert.ok(result.draft.entries.length >= 3);
  const lab = result.draft.entries.find((e) => e.subject.name.toLowerCase().includes("lab"));
  assert.ok(lab);
  assert.equal(lab.sessionType, "laboratory");
  const lunch = result.draft.entries.find((e) => e.sessionType === "break");
  assert.ok(lunch);
});

test("OCR parser handles horizontal weekday columns and flags missing timings", () => {
  const result = parseTimetableFromOCR(
    [
      { text: "Monday", confidence: 0.95, bbox: { x0: 120, y0: 10, x1: 200, y1: 30 } },
      { text: "Tuesday", confidence: 0.95, bbox: { x0: 260, y0: 10, x1: 340, y1: 30 } },
      { text: "09:00-10:00", confidence: 0.9, bbox: { x0: 10, y0: 50, x1: 90, y1: 70 } },
      { text: "Calculus", confidence: 0.85, bbox: { x0: 120, y0: 50, x1: 200, y1: 70 } },
      { text: "Discrete Math", confidence: 0.55, bbox: { x0: 260, y0: 50, x1: 340, y1: 70 } },
    ],
    "",
  );
  assert.equal(result.draft.entries.length, 2);
  assert.equal(result.draft.entries[0].weekday, 1);
  assert.equal(result.draft.entries[1].weekday, 2);
  assert.ok(result.issues.some((i) => i.severity === "warning"));
});

test("draft validation, image magic bytes, and deterministic colors work accurately", () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const bad = new Uint8Array([0x00, 0x01, 0x02, 0x03, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(detectTimetableImageExt(jpeg)?.ext, "jpg");
  assert.equal(detectTimetableImageExt(png)?.ext, "png");
  assert.equal(detectTimetableImageExt(bad), null);

  assert.equal(deterministicSubjectColor("Calculus"), deterministicSubjectColor("calculus "));

  const clean = sanitizeDraft({
    name: "  Sem 4  ",
    effectiveFrom: "2026-12-07",
    source: "manual",
    entries: [entry],
    exceptions: [{ id: "ex1", date: "2026-12-07", kind: "cancellation", entryId: "missing", note: "" }],
  });
  const confirmIssues = validateTimetableDraft(clean, "confirm");
  assert.ok(confirmIssues.some((i) => i.severity === "error" && i.message.includes("missing")));
});
