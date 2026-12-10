import assert from "node:assert/strict";
import test from "node:test";
import { addDays, dateInZone, scheduleForDate, validateEntries, weekdayOf } from "../src/lib/timetable/logic.ts";
import { timetableService } from "../src/lib/timetable/service.ts";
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
test("every production service method explicitly rejects pending integration", async () => {
  for (const [name, operation] of Object.entries(timetableService)) {
    const result = await operation(); assert.equal(result.ok, false, name); assert.equal(result.code, "pending-integration", name);
  }
});
