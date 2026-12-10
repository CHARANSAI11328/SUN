import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dateInZone, minutes, scheduleForDate } from "./logic";
import { computeTimetableSummary, getActiveVersion } from "./serverRepository";
import type { TimetableEntry, TimetableException } from "./types";

/**
 * Reusable Phase 05 contract for Dashboard, Morning Summaries, Study Planner,
 * and Travel Learning Mode. Never fabricates schedule entries.
 */
export async function getMorningTimetableSummary(
  client: SupabaseClient,
  userId: string,
  timezone?: string,
): Promise<{
  hasActiveTimetable: boolean;
  date: string;
  classes: TimetableEntry[];
  nextClass: TimetableEntry | null;
  collegeStartTime: string | null;
  collegeEndTime: string | null;
  academicHoursWeekly: number;
  freePeriods: TimetableEntry[];
  exceptions: TimetableException[];
}> {
  const today = dateInZone(new Date(), timezone);
  const version = await getActiveVersion(client, userId);

  if (!version) {
    return {
      hasActiveTimetable: false,
      date: today,
      classes: [],
      nextClass: null,
      collegeStartTime: null,
      collegeEndTime: null,
      academicHoursWeekly: 0,
      freePeriods: [],
      exceptions: [],
    };
  }

  const todayExceptions = version.exceptions.filter((ex) => ex.date === today);
  const todayAll = scheduleForDate(version.entries, version.exceptions, today);
  const classes = todayAll.filter(
    (e) => e.sessionType !== "break" && e.sessionType !== "free",
  );
  const freePeriods = todayAll.filter((e) => e.sessionType === "free");
  const summary = computeTimetableSummary(version, timezone);

  const activeNonCancelled = todayAll.filter((e) => e.status !== "cancelled");
  const collegeStartTime =
    activeNonCancelled.length > 0 ? activeNonCancelled[0].startTime : null;
  const collegeEndTime =
    activeNonCancelled.length > 0
      ? activeNonCancelled.reduce(
          (latest, e) =>
            minutes(e.endTime) > minutes(latest) ? e.endTime : latest,
          activeNonCancelled[0].endTime,
        )
      : null;

  return {
    hasActiveTimetable: true,
    date: today,
    classes,
    nextClass: summary.nextClass,
    collegeStartTime,
    collegeEndTime,
    academicHoursWeekly: summary.academicHours,
    freePeriods,
    exceptions: todayExceptions,
  };
}
