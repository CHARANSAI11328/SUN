import assert from "node:assert/strict";
import test from "node:test";
import {
  buildRoutineSummary,
  calculateCommuteMetrics,
  formatDuration,
  formatTime12Hour,
  getHolidayDays,
  minutesBetween,
} from "../src/lib/onboarding/time.ts";
import {
  defaultNotifications,
  emptyTravelRoutine,
} from "../src/lib/onboarding/defaults.ts";

test("minutesBetween handles daytime and midnight-crossing schedules", () => {
  assert.equal(minutesBetween("09:00", "16:30"), 450);
  assert.equal(minutesBetween("23:30", "06:30"), 420);
  assert.equal(minutesBetween("22:45", "01:15"), 150);
  assert.equal(minutesBetween("08:00", "08:00"), 0);
});

test("formatDuration and formatTime12Hour format accurately", () => {
  assert.equal(formatDuration(0), "0 min");
  assert.equal(formatDuration(45), "45 min");
  assert.equal(formatDuration(120), "2 hr");
  assert.equal(formatDuration(210), "3 hr 30 min");
  assert.equal(formatTime12Hour("00:05"), "12:05 AM");
  assert.equal(formatTime12Hour("13:45"), "1:45 PM");
});

test("getHolidayDays derives weekly holidays from working days", () => {
  assert.deepEqual(getHolidayDays([1, 2, 3, 4, 5]), [6, 7]);
  assert.deepEqual(getHolidayDays([1, 2, 3, 4, 5, 6]), [7]);
  assert.deepEqual(getHolidayDays([1, 2, 3, 4, 5, 6, 7]), []);
});

test("calculateCommuteMetrics computes morning, evening, daily, and weekly totals with overrides", () => {
  const commute = {
    ...emptyTravelRoutine(),
    travelMethod: "college_bus",
    morningDeparture: "07:30",
    morningArrival: "08:45",
    eveningDeparture: "16:45",
    eveningArrival: "18:10",
    dayOverrides: {
      3: {
        morningDeparture: "09:00",
        morningArrival: "09:45",
        eveningDeparture: "15:00",
        eveningArrival: "15:45",
      },
    },
  };

  const metrics = calculateCommuteMetrics([1, 2, 3, 4, 5], commute);
  assert.equal(metrics.active, true);
  assert.equal(metrics.morningMinutes, 75);
  assert.equal(metrics.eveningMinutes, 85);
  assert.equal(metrics.dailyMinutes, 160);
  // 4 regular days * 160 (640) + 1 override day * 90 = 730
  assert.equal(metrics.weeklyMinutes, 730);
  assert.equal(metrics.overrideDaysCount, 1);

  const noCommute = calculateCommuteMetrics([1, 2, 3, 4, 5], {
    ...commute,
    travelMethod: "none",
  });
  assert.equal(noCommute.active, false);
  assert.equal(noCommute.dailyMinutes, 0);
  assert.equal(noCommute.weeklyMinutes, 0);
});

test("buildRoutineSummary calculates midnight-crossing sleep and college durations", () => {
  const summary = buildRoutineSummary({
    wakeUpTime: "06:15",
    bedtime: "23:45",
    collegeStartTime: "09:00",
    collegeEndTime: "16:30",
    breakfastTime: "07:15",
    lunchTime: "13:00",
    dinnerTime: "20:30",
    afterCollegeRestMinutes: 45,
    workingDays: [1, 2, 3, 4, 5],
    dayOverrides: {},
  });
  assert.equal(summary.sleepMinutes, 390);
  assert.equal(summary.collegeMinutes, 450);
  assert.equal(summary.crossesMidnightBedtime, true);
  assert.equal(summary.crossesMidnightCollege, false);
  assert.equal(summary.blocks.length, 7);
});

test("defaultNotifications has all 11 categories and keeps personalized_letters disabled by default", () => {
  const notif = defaultNotifications("Asia/Kolkata");
  assert.equal(notif.categories.length, 11);
  const letters = notif.categories.find(
    (c) => c.category === "personalized_letters",
  );
  assert.ok(letters);
  assert.equal(letters.enabled, false);
});
