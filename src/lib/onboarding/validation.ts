import {
  ALL_WEEKDAYS,
  minutesBetween,
  normalizeTimeString,
} from "./time";
import type {
  AcademicInfoData,
  AcademicPriority,
  DailyRoutineData,
  DayCommuteOverride,
  DayRoutineOverride,
  LanguageCode,
  LearningMethod,
  NotificationCategory,
  NotificationCategoryPreference,
  NotificationFrequency,
  NotificationSchedulingPref,
  NotificationsData,
  PersonalInfoData,
  StudyPreferencesData,
  StudyTimePreference,
  TimetablePrepData,
  TimetableSetupPref,
  TravelActivity,
  TravelMethod,
  TravelRoutineData,
  Weekday,
} from "./types";

export interface ValidationOutcome<T> {
  ok: boolean;
  data?: T;
  error?: string;
  fieldErrors?: Record<string, string>;
}

const LANGUAGES = new Set<LanguageCode>(["en", "te"]);
const TRAVEL_METHODS = new Set<TravelMethod>([
  "college_bus",
  "public_bus",
  "train",
  "car",
  "walking",
  "other",
  "none",
]);
const TRAVEL_ACTIVITIES = new Set<TravelActivity>([
  "audio_lessons",
  "short_notes",
  "flashcards",
  "quick_quizzes",
  "rest_relaxation",
  "no_learning",
]);
const STUDY_TIMES = new Set<StudyTimePreference>([
  "early_morning",
  "morning",
  "afternoon",
  "evening",
  "night",
  "flexible",
]);
const LEARNING_METHODS = new Set<LearningMethod>([
  "reading_notes",
  "audio_learning",
  "video_learning",
  "practice_questions",
  "flashcards",
  "written_revision",
]);
const ACADEMIC_PRIORITIES = new Set<AcademicPriority>([
  "daily_revision",
  "upcoming_exams",
  "assignments",
  "backlog_clearance",
  "skill_building",
  "balanced",
]);
const NOTIFICATION_CATEGORIES = new Set<NotificationCategory>([
  "morning_greeting",
  "daily_timetable",
  "travel_learning",
  "meal_reminder",
  "hydration_reminder",
  "assignment_deadline",
  "exam_reminder",
  "evening_study",
  "rest_reminder",
  "goodnight_message",
  "personalized_letters",
]);
const SCHEDULING_PREFS = new Set<NotificationSchedulingPref>([
  "standard",
  "before_event",
  "gentle_window",
  "exam_countdown",
]);
const FREQUENCIES = new Set<NotificationFrequency>([
  "minimal",
  "balanced",
  "frequent",
]);
const TIMETABLE_PREFS = new Set<TimetableSetupPref>([
  "image_upload",
  "manual_entry",
  "setup_later",
]);
const WEEKEND_MODES = new Set(["same", "lighter", "focused", "rest"] as const);

function cleanText(raw: unknown): string {
  return typeof raw === "string" ? raw.trim() : "";
}

function parseWeekdays(raw: unknown): Weekday[] {
  if (!Array.isArray(raw)) return [];
  const valid = new Set<Weekday>();
  for (const item of raw) {
    const num = Number(item);
    if (ALL_WEEKDAYS.includes(num as Weekday)) {
      valid.add(num as Weekday);
    }
  }
  return Array.from(valid).sort((a, b) => a - b);
}

export function isValidTimezone(tz: string): boolean {
  const cleaned = tz.trim();
  if (!cleaned || cleaned.length > 64) return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: cleaned });
    return true;
  } catch {
    return false;
  }
}

export function validateStep1(input: {
  fullName: unknown;
  preferredName: unknown;
  preferredLanguage: unknown;
}): ValidationOutcome<Pick<PersonalInfoData, "fullName" | "preferredName" | "preferredLanguage">> {
  const fullName = cleanText(input.fullName);
  const preferredName = cleanText(input.preferredName);
  const preferredLanguage = cleanText(input.preferredLanguage) as LanguageCode;
  const fieldErrors: Record<string, string> = {};

  if (!fullName || fullName.length > 100) {
    fieldErrors.fullName = "Enter your full name using 1–100 characters.";
  }
  if (!preferredName || preferredName.length > 80) {
    fieldErrors.preferredName =
      "Enter your preferred name or nickname using 1–80 characters.";
  }
  if (!LANGUAGES.has(preferredLanguage)) {
    fieldErrors.preferredLanguage = "Select English or Telugu.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      error: "Please review your personal details.",
      fieldErrors,
    };
  }

  return {
    ok: true,
    data: { fullName, preferredName, preferredLanguage },
  };
}

export function validateStep2(input: {
  institutionName: unknown;
  degree: unknown;
  department: unknown;
  academicYear: unknown;
  semester: unknown;
  section: unknown;
}): ValidationOutcome<AcademicInfoData> {
  const institutionName = cleanText(input.institutionName);
  const degree = cleanText(input.degree);
  const department = cleanText(input.department);
  const academicYear = cleanText(input.academicYear);
  const semester = cleanText(input.semester);
  const section = cleanText(input.section);
  const fieldErrors: Record<string, string> = {};

  if (institutionName.length < 2 || institutionName.length > 160) {
    fieldErrors.institutionName =
      "Enter your college or institution name (2–160 characters).";
  }
  if (!degree || degree.length > 100) {
    fieldErrors.degree = "Enter your degree or course (up to 100 characters).";
  }
  if (!department || department.length > 120) {
    fieldErrors.department =
      "Enter your department or specialization (up to 120 characters).";
  }
  if (!academicYear || academicYear.length > 40) {
    fieldErrors.academicYear = "Select or enter your academic year.";
  }
  if (!semester || semester.length > 40) {
    fieldErrors.semester = "Select or enter your current semester.";
  }
  if (section.length > 30) {
    fieldErrors.section = "Section must be 30 characters or fewer.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      error: "Please fill in all required academic details.",
      fieldErrors,
    };
  }

  return {
    ok: true,
    data: {
      institutionName,
      degree,
      department,
      academicYear,
      semester,
      section,
    },
  };
}

export function validateStep3(input: unknown): ValidationOutcome<DailyRoutineData> {
  const raw = (input && typeof input === "object" ? input : {}) as Record<
    string,
    unknown
  >;
  const fieldErrors: Record<string, string> = {};

  const wakeUpTime = normalizeTimeString(cleanText(raw.wakeUpTime));
  const bedtime = normalizeTimeString(cleanText(raw.bedtime));
  const collegeStartTime = normalizeTimeString(cleanText(raw.collegeStartTime));
  const collegeEndTime = normalizeTimeString(cleanText(raw.collegeEndTime));
  const breakfastRaw = cleanText(raw.breakfastTime);
  const lunchRaw = cleanText(raw.lunchTime);
  const dinnerRaw = cleanText(raw.dinnerTime);
  const breakfastTime = breakfastRaw ? normalizeTimeString(breakfastRaw) : "";
  const lunchTime = lunchRaw ? normalizeTimeString(lunchRaw) : "";
  const dinnerTime = dinnerRaw ? normalizeTimeString(dinnerRaw) : "";

  if (!wakeUpTime) fieldErrors.wakeUpTime = "Select your wake-up time.";
  if (!bedtime) fieldErrors.bedtime = "Select your bedtime.";
  if (wakeUpTime && bedtime && wakeUpTime === bedtime) {
    fieldErrors.bedtime = "Bedtime must be different from wake-up time.";
  }

  if (!collegeStartTime) {
    fieldErrors.collegeStartTime = "Select your college start time.";
  }
  if (!collegeEndTime) {
    fieldErrors.collegeEndTime = "Select your college end time.";
  }
  if (
    collegeStartTime &&
    collegeEndTime &&
    collegeStartTime === collegeEndTime
  ) {
    fieldErrors.collegeEndTime =
      "College end time must differ from start time.";
  }

  if (breakfastRaw && !breakfastTime) {
    fieldErrors.breakfastTime = "Enter a valid breakfast time.";
  }
  if (lunchRaw && !lunchTime) {
    fieldErrors.lunchTime = "Enter a valid lunch time.";
  }
  if (dinnerRaw && !dinnerTime) {
    fieldErrors.dinnerTime = "Enter a valid dinner time.";
  }

  const restRaw = Number(raw.afterCollegeRestMinutes);
  const afterCollegeRestMinutes = Number.isFinite(restRaw)
    ? Math.round(restRaw)
    : -1;
  if (afterCollegeRestMinutes < 0 || afterCollegeRestMinutes > 360) {
    fieldErrors.afterCollegeRestMinutes =
      "Rest duration must be between 0 and 360 minutes.";
  }

  const workingDays = parseWeekdays(raw.workingDays);
  if (workingDays.length === 0) {
    fieldErrors.workingDays = "Select at least one regular college working day.";
  }

  const dayOverrides: Partial<Record<Weekday, DayRoutineOverride>> = {};
  if (raw.dayOverrides && typeof raw.dayOverrides === "object") {
    const workingSet = new Set(workingDays);
    for (const [k, val] of Object.entries(
      raw.dayOverrides as Record<string, unknown>,
    )) {
      const dayNum = Number(k) as Weekday;
      if (!workingSet.has(dayNum) || !val || typeof val !== "object") continue;
      const entry = val as Record<string, unknown>;
      const start = normalizeTimeString(cleanText(entry.collegeStartTime));
      const end = normalizeTimeString(cleanText(entry.collegeEndTime));
      if (!start || !end || start === end) {
        fieldErrors[`override_${dayNum}`] =
          "Provide distinct start and end times for day overrides.";
      } else {
        dayOverrides[dayNum] = {
          collegeStartTime: start,
          collegeEndTime: end,
        };
      }
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      error: "Please review your daily routine timings.",
      fieldErrors,
    };
  }

  return {
    ok: true,
    data: {
      wakeUpTime,
      bedtime,
      collegeStartTime,
      collegeEndTime,
      breakfastTime,
      lunchTime,
      dinnerTime,
      afterCollegeRestMinutes,
      workingDays,
      dayOverrides,
    },
  };
}

export function validateStep4(
  input: unknown,
  workingDays: Weekday[],
): ValidationOutcome<TravelRoutineData> {
  const raw = (input && typeof input === "object" ? input : {}) as Record<
    string,
    unknown
  >;
  const fieldErrors: Record<string, string> = {};

  const travelMethod = cleanText(raw.travelMethod) as TravelMethod;
  if (!TRAVEL_METHODS.has(travelMethod)) {
    fieldErrors.travelMethod = "Select your primary travel method.";
  }

  const rawActivities = Array.isArray(raw.learningPreferences)
    ? raw.learningPreferences
    : [];
  const filteredActivities = Array.from(
    new Set(
      rawActivities
        .map((a) => cleanText(a) as TravelActivity)
        .filter((a) => TRAVEL_ACTIVITIES.has(a)),
    ),
  );

  if (
    filteredActivities.includes("no_learning") &&
    filteredActivities.length > 1
  ) {
    fieldErrors.learningPreferences =
      '"No learning during travel" cannot be combined with active travel activities.';
  }

  if (travelMethod === "none") {
    if (Object.keys(fieldErrors).length > 0) {
      return {
        ok: false,
        error: "Please check your travel preferences.",
        fieldErrors,
      };
    }
    return {
      ok: true,
      data: {
        travelMethod: "none",
        morningDeparture: "",
        morningArrival: "",
        eveningDeparture: "",
        eveningArrival: "",
        learningPreferences: [],
        dayOverrides: {},
      },
    };
  }

  const morningDeparture = normalizeTimeString(cleanText(raw.morningDeparture));
  const morningArrival = normalizeTimeString(cleanText(raw.morningArrival));
  const eveningDeparture = normalizeTimeString(cleanText(raw.eveningDeparture));
  const eveningArrival = normalizeTimeString(cleanText(raw.eveningArrival));

  if (!morningDeparture) {
    fieldErrors.morningDeparture = "Enter departure time from home.";
  }
  if (!morningArrival) {
    fieldErrors.morningArrival = "Enter arrival time at college.";
  }
  if (!eveningDeparture) {
    fieldErrors.eveningDeparture = "Enter departure time from college.";
  }
  if (!eveningArrival) {
    fieldErrors.eveningArrival = "Enter arrival time at home.";
  }

  if (morningDeparture && morningArrival) {
    const mins = minutesBetween(morningDeparture, morningArrival);
    if (mins <= 0 || mins > 480) {
      fieldErrors.morningArrival =
        "Morning commute duration must be between 1 minute and 8 hours.";
    }
  }
  if (eveningDeparture && eveningArrival) {
    const mins = minutesBetween(eveningDeparture, eveningArrival);
    if (mins <= 0 || mins > 480) {
      fieldErrors.eveningArrival =
        "Evening commute duration must be between 1 minute and 8 hours.";
    }
  }

  const dayOverrides: Partial<Record<Weekday, DayCommuteOverride>> = {};
  if (raw.dayOverrides && typeof raw.dayOverrides === "object") {
    const workingSet = new Set(workingDays);
    for (const [k, val] of Object.entries(
      raw.dayOverrides as Record<string, unknown>,
    )) {
      const dayNum = Number(k) as Weekday;
      if (!workingSet.has(dayNum) || !val || typeof val !== "object") continue;
      const entry = val as Record<string, unknown>;
      const md = normalizeTimeString(cleanText(entry.morningDeparture));
      const ma = normalizeTimeString(cleanText(entry.morningArrival));
      const ed = normalizeTimeString(cleanText(entry.eveningDeparture));
      const ea = normalizeTimeString(cleanText(entry.eveningArrival));
      const mMins = md && ma ? minutesBetween(md, ma) : 0;
      const eMins = ed && ea ? minutesBetween(ed, ea) : 0;
      if (!md || !ma || !ed || !ea || mMins <= 0 || mMins > 480 || eMins <= 0 || eMins > 480) {
        fieldErrors[`commute_override_${dayNum}`] =
          "Each commute override leg must be between 1 minute and 8 hours.";
      } else {
        dayOverrides[dayNum] = {
          morningDeparture: md,
          morningArrival: ma,
          eveningDeparture: ed,
          eveningArrival: ea,
        };
      }
    }
  }

  if (filteredActivities.length === 0) {
    fieldErrors.learningPreferences =
      "Select at least one travel activity or choose 'No learning during travel'.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      error: "Please review your travel routine timings and preferences.",
      fieldErrors,
    };
  }

  return {
    ok: true,
    data: {
      travelMethod,
      morningDeparture,
      morningArrival,
      eveningDeparture,
      eveningArrival,
      learningPreferences: filteredActivities,
      dayOverrides,
    },
  };
}

export function validateStep5(
  input: unknown,
): ValidationOutcome<StudyPreferencesData> {
  const raw = (input && typeof input === "object" ? input : {}) as Record<
    string,
    unknown
  >;
  const fieldErrors: Record<string, string> = {};

  const dailyStudyTargetMinutes = Math.round(Number(raw.dailyStudyTargetMinutes));
  const sessionDurationMinutes = Math.round(Number(raw.sessionDurationMinutes));
  const breakDurationMinutes = Math.round(Number(raw.breakDurationMinutes));
  const preferredStudyTime = cleanText(
    raw.preferredStudyTime,
  ) as StudyTimePreference;
  const energyBasedPlanningEnabled = Boolean(raw.energyBasedPlanningEnabled);

  if (
    !Number.isFinite(dailyStudyTargetMinutes) ||
    dailyStudyTargetMinutes < 15 ||
    dailyStudyTargetMinutes > 720
  ) {
    fieldErrors.dailyStudyTargetMinutes =
      "Daily study target must be between 15 and 720 minutes.";
  }
  if (
    !Number.isFinite(sessionDurationMinutes) ||
    sessionDurationMinutes < 10 ||
    sessionDurationMinutes > 180
  ) {
    fieldErrors.sessionDurationMinutes =
      "Study session duration must be between 10 and 180 minutes.";
  }
  if (
    !Number.isFinite(breakDurationMinutes) ||
    breakDurationMinutes < 5 ||
    breakDurationMinutes > 60
  ) {
    fieldErrors.breakDurationMinutes =
      "Break duration must be between 5 and 60 minutes.";
  }
  if (!STUDY_TIMES.has(preferredStudyTime)) {
    fieldErrors.preferredStudyTime = "Select your preferred study time.";
  }

  const learningMethods = Array.from(
    new Set(
      (Array.isArray(raw.learningMethods) ? raw.learningMethods : [])
        .map((m) => cleanText(m) as LearningMethod)
        .filter((m) => LEARNING_METHODS.has(m)),
    ),
  );
  if (learningMethods.length === 0) {
    fieldErrors.learningMethods = "Select at least one preferred learning method.";
  }

  const academicPriorities = Array.from(
    new Set(
      (Array.isArray(raw.academicPriorities) ? raw.academicPriorities : [])
        .map((p) => cleanText(p) as AcademicPriority)
        .filter((p) => ACADEMIC_PRIORITIES.has(p)),
    ),
  );
  if (academicPriorities.length === 0) {
    fieldErrors.academicPriorities = "Select at least one academic priority.";
  }

  const wp = (raw.weekendPreferences && typeof raw.weekendPreferences === "object"
    ? raw.weekendPreferences
    : {}) as Record<string, unknown>;
  const mode = cleanText(wp.mode) as StudyPreferencesData["weekendPreferences"]["mode"];
  const targetMinutes = Math.round(Number(wp.targetMinutes ?? 0));
  if (!WEEKEND_MODES.has(mode)) {
    fieldErrors.weekendMode = "Select a weekend study preference.";
  }
  if (
    !Number.isFinite(targetMinutes) ||
    targetMinutes < 0 ||
    targetMinutes > 720 ||
    (mode !== "rest" && targetMinutes < 15)
  ) {
    fieldErrors.weekendTargetMinutes =
      mode === "rest"
        ? "Weekend target must be between 0 and 720 minutes."
        : "Weekend target must be between 15 and 720 minutes.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      error: "Please check your study preference settings.",
      fieldErrors,
    };
  }

  return {
    ok: true,
    data: {
      dailyStudyTargetMinutes,
      sessionDurationMinutes,
      breakDurationMinutes,
      preferredStudyTime,
      learningMethods,
      academicPriorities,
      weekendPreferences: {
        mode,
        targetMinutes: mode === "rest" ? 0 : targetMinutes,
      },
      energyBasedPlanningEnabled,
    },
  };
}

export function validateStep6(
  input: unknown,
): ValidationOutcome<NotificationsData> {
  const raw = (input && typeof input === "object" ? input : {}) as Record<
    string,
    unknown
  >;
  const fieldErrors: Record<string, string> = {};

  const sRaw = (raw.settings && typeof raw.settings === "object"
    ? raw.settings
    : {}) as Record<string, unknown>;

  const globallyEnabled = Boolean(sRaw.globallyEnabled);
  const quietHoursEnabled = Boolean(sRaw.quietHoursEnabled);
  const quietHoursStart = normalizeTimeString(cleanText(sRaw.quietHoursStart));
  const quietHoursEnd = normalizeTimeString(cleanText(sRaw.quietHoursEnd));
  const timezone = cleanText(sRaw.timezone);
  const frequency = cleanText(sRaw.frequency) as NotificationFrequency;

  if (!isValidTimezone(timezone)) {
    fieldErrors.timezone = "Enter or select a valid IANA timezone (e.g. Asia/Kolkata).";
  }
  if (!FREQUENCIES.has(frequency)) {
    fieldErrors.frequency = "Select a notification frequency preference.";
  }
  if (quietHoursEnabled) {
    if (!quietHoursStart || !quietHoursEnd || quietHoursStart === quietHoursEnd) {
      fieldErrors.quietHours =
        "Provide distinct quiet-hours start and end times.";
    }
  }

  const rawCategories = Array.isArray(raw.categories) ? raw.categories : [];
  const categoriesMap = new Map<
    NotificationCategory,
    NotificationCategoryPreference
  >();

  for (const item of rawCategories) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const category = cleanText(obj.category) as NotificationCategory;
    if (!NOTIFICATION_CATEGORIES.has(category)) continue;

    const enabled = Boolean(obj.enabled);
    const timeRaw = cleanText(obj.preferredTime);
    const preferredTime = timeRaw ? normalizeTimeString(timeRaw) : "";
    const applicableDays = parseWeekdays(obj.applicableDays);
    const schedulingPreference = cleanText(
      obj.schedulingPreference,
    ) as NotificationSchedulingPref;

    if (enabled && !preferredTime) {
      fieldErrors[`cat_time_${category}`] = "Select a preferred time.";
    }
    if (enabled && applicableDays.length === 0) {
      fieldErrors[`cat_days_${category}`] = "Select at least one day.";
    }
    if (!SCHEDULING_PREFS.has(schedulingPreference)) {
      fieldErrors[`cat_sched_${category}`] = "Select a scheduling preference.";
    }

    categoriesMap.set(category, {
      category,
      enabled,
      preferredTime: preferredTime || "09:00",
      applicableDays: applicableDays.length > 0 ? applicableDays : ALL_WEEKDAYS,
      schedulingPreference: SCHEDULING_PREFS.has(schedulingPreference)
        ? schedulingPreference
        : "standard",
    });
  }

  if (categoriesMap.size !== NOTIFICATION_CATEGORIES.size) {
    fieldErrors.categories = "All notification categories must be configured.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      error: "Please review your notification settings.",
      fieldErrors,
    };
  }

  const orderedCategories = Array.from(NOTIFICATION_CATEGORIES).map(
    (c) => categoriesMap.get(c)!,
  );

  return {
    ok: true,
    data: {
      settings: {
        globallyEnabled,
        quietHoursEnabled,
        quietHoursStart: quietHoursStart || "22:30",
        quietHoursEnd: quietHoursEnd || "06:00",
        timezone,
        frequency,
      },
      categories: orderedCategories,
    },
  };
}

export function validateStep7(input: unknown): ValidationOutcome<TimetablePrepData> {
  const raw = (input && typeof input === "object" ? input : {}) as Record<
    string,
    unknown
  >;
  const preference = cleanText(raw.preference) as TimetableSetupPref;
  if (!TIMETABLE_PREFS.has(preference)) {
    return {
      ok: false,
      error: "Choose how you would like to prepare your timetable.",
      fieldErrors: {
        preference: "Select one of the three timetable setup options.",
      },
    };
  }

  return {
    ok: true,
    data: {
      preference,
      hasTimetableImage: preference === "image_upload",
    },
  };
}

export const AVATAR_MAX_BYTES = 5 * 1024 * 1024;

export function detectAvatarImageExt(
  bytes: Uint8Array,
): { ext: "jpg" | "png" | "webp"; mime: string } | null {
  if (bytes.length < 12) return null;
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ext: "jpg", mime: "image/jpeg" };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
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
  // WebP: "RIFF" .... "WEBP"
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
