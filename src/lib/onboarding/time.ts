import type { DailyRoutineData, TravelRoutineData, Weekday } from "./types";

export const WEEKDAY_LABELS: Record<Weekday, { short: string; full: string }> = {
  1: { short: "Mon", full: "Monday" },
  2: { short: "Tue", full: "Tuesday" },
  3: { short: "Wed", full: "Wednesday" },
  4: { short: "Thu", full: "Thursday" },
  5: { short: "Fri", full: "Friday" },
  6: { short: "Sat", full: "Saturday" },
  7: { short: "Sun", full: "Sunday" },
};

export const ALL_WEEKDAYS: Weekday[] = [1, 2, 3, 4, 5, 6, 7];

export function normalizeTimeString(value: string | null | undefined): string {
  if (!value) return "";
  const match = /^(\d{2}):(\d{2})(?::\d{2})?$/.exec(value.trim());
  if (!match) return "";
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return "";
  return `${match[1]}:${match[2]}`;
}

export function parseTimeMinutes(value: string): number | null {
  const norm = normalizeTimeString(value);
  if (!norm) return null;
  const [h, m] = norm.split(":").map(Number);
  return h * 60 + m;
}

/**
 * Computes positive duration in minutes from start to end,
 * naturally supporting schedules that cross midnight.
 */
export function minutesBetween(startTime: string, endTime: string): number {
  const start = parseTimeMinutes(startTime);
  const end = parseTimeMinutes(endTime);
  if (start === null || end === null) return 0;
  if (end === start) return 0;
  return end > start ? end - start : 1440 - start + end;
}

export function formatDuration(totalMinutes: number): string {
  if (!Number.isFinite(totalMinutes) || totalMinutes <= 0) return "0 min";
  const rounded = Math.round(totalMinutes);
  const hours = Math.floor(rounded / 60);
  const mins = rounded % 60;
  if (hours === 0) return `${mins} min`;
  if (mins === 0) return `${hours} hr`;
  return `${hours} hr ${mins} min`;
}

export function formatTime12Hour(hhmm: string): string {
  const mins = parseTimeMinutes(hhmm);
  if (mins === null) return "Not set";
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

export function getHolidayDays(workingDays: Weekday[]): Weekday[] {
  const active = new Set(workingDays);
  return ALL_WEEKDAYS.filter((d) => !active.has(d));
}

export interface CommuteMetrics {
  active: boolean;
  morningMinutes: number;
  eveningMinutes: number;
  dailyMinutes: number;
  weeklyMinutes: number;
  workingDaysCount: number;
  overrideDaysCount: number;
}

export function calculateCommuteMetrics(
  workingDays: Weekday[],
  commute: TravelRoutineData,
): CommuteMetrics {
  if (commute.travelMethod === "none") {
    return {
      active: false,
      morningMinutes: 0,
      eveningMinutes: 0,
      dailyMinutes: 0,
      weeklyMinutes: 0,
      workingDaysCount: workingDays.length,
      overrideDaysCount: 0,
    };
  }

  const baseMorning = minutesBetween(
    commute.morningDeparture,
    commute.morningArrival,
  );
  const baseEvening = minutesBetween(
    commute.eveningDeparture,
    commute.eveningArrival,
  );
  const dailyMinutes = baseMorning + baseEvening;

  let weeklyMinutes = 0;
  let overrideDaysCount = 0;

  for (const day of workingDays) {
    const ov = commute.dayOverrides[day];
    if (
      ov &&
      normalizeTimeString(ov.morningDeparture) &&
      normalizeTimeString(ov.morningArrival) &&
      normalizeTimeString(ov.eveningDeparture) &&
      normalizeTimeString(ov.eveningArrival)
    ) {
      overrideDaysCount += 1;
      weeklyMinutes +=
        minutesBetween(ov.morningDeparture, ov.morningArrival) +
        minutesBetween(ov.eveningDeparture, ov.eveningArrival);
    } else {
      weeklyMinutes += dailyMinutes;
    }
  }

  return {
    active: true,
    morningMinutes: baseMorning,
    eveningMinutes: baseEvening,
    dailyMinutes,
    weeklyMinutes,
    workingDaysCount: workingDays.length,
    overrideDaysCount,
  };
}

export interface RoutineSummaryBlock {
  label: string;
  time: string;
  detail: string;
}

export function buildRoutineSummary(routine: DailyRoutineData): {
  sleepMinutes: number;
  collegeMinutes: number;
  crossesMidnightBedtime: boolean;
  crossesMidnightCollege: boolean;
  blocks: RoutineSummaryBlock[];
} {
  const sleepMinutes = minutesBetween(routine.bedtime, routine.wakeUpTime);
  const collegeMinutes = minutesBetween(
    routine.collegeStartTime,
    routine.collegeEndTime,
  );

  const wakeM = parseTimeMinutes(routine.wakeUpTime);
  const bedM = parseTimeMinutes(routine.bedtime);
  const startM = parseTimeMinutes(routine.collegeStartTime);
  const endM = parseTimeMinutes(routine.collegeEndTime);

  const crossesMidnightBedtime =
    wakeM !== null && bedM !== null && bedM > wakeM;
  const crossesMidnightCollege =
    startM !== null && endM !== null && endM < startM;

  const blocks: RoutineSummaryBlock[] = [];
  if (wakeM !== null) {
    blocks.push({
      label: "Wake up",
      time: formatTime12Hour(routine.wakeUpTime),
      detail:
        sleepMinutes > 0
          ? `${formatDuration(sleepMinutes)} rest window`
          : "Day begins",
    });
  }
  if (parseTimeMinutes(routine.breakfastTime) !== null) {
    blocks.push({
      label: "Breakfast",
      time: formatTime12Hour(routine.breakfastTime),
      detail: "Morning meal",
    });
  }
  if (startM !== null && endM !== null) {
    blocks.push({
      label: "College hours",
      time: `${formatTime12Hour(routine.collegeStartTime)} – ${formatTime12Hour(routine.collegeEndTime)}`,
      detail:
        collegeMinutes > 0
          ? `${formatDuration(collegeMinutes)}${crossesMidnightCollege ? " (crosses midnight)" : ""}`
          : "Select distinct start & end times",
    });
  }
  if (parseTimeMinutes(routine.lunchTime) !== null) {
    blocks.push({
      label: "Lunch",
      time: formatTime12Hour(routine.lunchTime),
      detail: "Midday break",
    });
  }
  if (routine.afterCollegeRestMinutes > 0) {
    blocks.push({
      label: "Post-college rest",
      time: formatDuration(routine.afterCollegeRestMinutes),
      detail: "Recharge after reaching home",
    });
  }
  if (parseTimeMinutes(routine.dinnerTime) !== null) {
    blocks.push({
      label: "Dinner",
      time: formatTime12Hour(routine.dinnerTime),
      detail: "Evening meal",
    });
  }
  if (bedM !== null) {
    blocks.push({
      label: "Bedtime",
      time: formatTime12Hour(routine.bedtime),
      detail: crossesMidnightBedtime ? "Overnight rest starts" : "Rest window starts",
    });
  }

  return {
    sleepMinutes,
    collegeMinutes,
    crossesMidnightBedtime,
    crossesMidnightCollege,
    blocks,
  };
}
