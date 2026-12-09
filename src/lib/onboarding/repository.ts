import "server-only";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import {
  NOTIFICATION_CATEGORY_META,
  defaultNotifications,
  emptyAcademicInfo,
  emptyDailyRoutine,
  emptyPersonalInfo,
  emptyStudyPreferences,
  emptyTimetablePrep,
  emptyTravelRoutine,
} from "./defaults";
import { ALL_WEEKDAYS, normalizeTimeString } from "./time";
import {
  validateStep1,
  validateStep2,
  validateStep3,
  validateStep4,
  validateStep5,
  validateStep6,
  validateStep7,
} from "./validation";
import type {
  AcademicInfoData,
  DailyRoutineData,
  DayCommuteOverride,
  DayRoutineOverride,
  NotificationCategory,
  NotificationCategoryPreference,
  NotificationsData,
  OnboardingState,
  StudyPreferencesData,
  TimetablePrepData,
  TravelRoutineData,
  Weekday,
} from "./types";

function parseWeekdayArray(raw: unknown, fallback: Weekday[] = []): Weekday[] {
  if (!Array.isArray(raw)) return fallback;
  const set = new Set<Weekday>();
  for (const item of raw) {
    const n = Number(item);
    if (ALL_WEEKDAYS.includes(n as Weekday)) {
      set.add(n as Weekday);
    }
  }
  return Array.from(set).sort((a, b) => a - b);
}

function parseRoutineOverrides(
  raw: unknown,
): Partial<Record<Weekday, DayRoutineOverride>> {
  const result: Partial<Record<Weekday, DayRoutineOverride>> = {};
  if (!raw || typeof raw !== "object") return result;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const day = Number(k) as Weekday;
    if (!ALL_WEEKDAYS.includes(day) || !v || typeof v !== "object") continue;
    const entry = v as Record<string, unknown>;
    const start = normalizeTimeString(String(entry.collegeStartTime ?? ""));
    const end = normalizeTimeString(String(entry.collegeEndTime ?? ""));
    if (start && end) {
      result[day] = { collegeStartTime: start, collegeEndTime: end };
    }
  }
  return result;
}

function parseCommuteOverrides(
  raw: unknown,
): Partial<Record<Weekday, DayCommuteOverride>> {
  const result: Partial<Record<Weekday, DayCommuteOverride>> = {};
  if (!raw || typeof raw !== "object") return result;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const day = Number(k) as Weekday;
    if (!ALL_WEEKDAYS.includes(day) || !v || typeof v !== "object") continue;
    const entry = v as Record<string, unknown>;
    const md = normalizeTimeString(String(entry.morningDeparture ?? ""));
    const ma = normalizeTimeString(String(entry.morningArrival ?? ""));
    const ed = normalizeTimeString(String(entry.eveningDeparture ?? ""));
    const ea = normalizeTimeString(String(entry.eveningArrival ?? ""));
    if (md && ma && ed && ea) {
      result[day] = {
        morningDeparture: md,
        morningArrival: ma,
        eveningDeparture: ed,
        eveningArrival: ea,
      };
    }
  }
  return result;
}

export async function loadOnboardingState(
  client: SupabaseClient,
  user: User,
): Promise<{ state?: OnboardingState; error?: string }> {
  try {
    const [
      profileRes,
      studentRes,
      routineRes,
      commuteRes,
      studyRes,
      notifSettingsRes,
      notifPrefsRes,
      progressRes,
    ] = await Promise.all([
      client
        .from("profiles")
        .select("full_name, avatar_url, onboarding_completed")
        .eq("id", user.id)
        .maybeSingle(),
      client
        .from("student_profiles")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle(),
      client
        .from("daily_routines")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle(),
      client
        .from("commute_preferences")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle(),
      client
        .from("study_preferences")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle(),
      client
        .from("notification_settings")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle(),
      client
        .from("notification_preferences")
        .select("*")
        .eq("user_id", user.id),
      client
        .from("onboarding_progress")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);

    const firstError =
      profileRes.error ??
      studentRes.error ??
      routineRes.error ??
      commuteRes.error ??
      studyRes.error ??
      notifSettingsRes.error ??
      notifPrefsRes.error ??
      progressRes.error;

    if (firstError) {
      return {
        error:
          "We could not load your saved onboarding details. Check that database setup is complete and try again.",
      };
    }

    const profile = profileRes.data;
    const student = studentRes.data;
    const routine = routineRes.data;
    const commute = commuteRes.data;
    const study = studyRes.data;
    const notifSettings = notifSettingsRes.data;
    const notifPrefs = notifPrefsRes.data ?? [];
    const progress = progressRes.data;

    const fullNameFromAuth =
      profile?.full_name ||
      String(
        user.user_metadata?.full_name ?? user.user_metadata?.name ?? "",
      ).slice(0, 100);

    const personal = emptyPersonalInfo(
      fullNameFromAuth,
      profile?.avatar_url ?? null,
    );
    if (student) {
      personal.preferredName = student.preferred_name ?? "";
      personal.preferredLanguage =
        student.preferred_language === "te" ? "te" : "en";
      personal.avatarStoragePath = student.avatar_storage_path ?? null;
    }

    const academic: AcademicInfoData = student
      ? {
          institutionName: student.institution_name ?? "",
          degree: student.degree ?? "",
          department: student.department ?? "",
          academicYear: student.academic_year ?? "",
          semester: student.semester ?? "",
          section: student.section ?? "",
        }
      : emptyAcademicInfo();

    const routineData: DailyRoutineData = routine
      ? {
          wakeUpTime: normalizeTimeString(routine.wake_up_time),
          bedtime: normalizeTimeString(routine.bedtime),
          collegeStartTime: normalizeTimeString(routine.college_start_time),
          collegeEndTime: normalizeTimeString(routine.college_end_time),
          breakfastTime: normalizeTimeString(routine.breakfast_time),
          lunchTime: normalizeTimeString(routine.lunch_time),
          dinnerTime: normalizeTimeString(routine.dinner_time),
          afterCollegeRestMinutes: Number(
            routine.after_college_rest_minutes ?? 30,
          ),
          workingDays: parseWeekdayArray(routine.working_days, []),
          dayOverrides: parseRoutineOverrides(routine.day_specific_overrides),
        }
      : emptyDailyRoutine();

    const commuteData: TravelRoutineData = commute
      ? {
          travelMethod: commute.travel_method,
          morningDeparture: normalizeTimeString(commute.morning_departure),
          morningArrival: normalizeTimeString(commute.morning_arrival),
          eveningDeparture: normalizeTimeString(commute.evening_departure),
          eveningArrival: normalizeTimeString(commute.evening_arrival),
          learningPreferences: Array.isArray(commute.learning_preferences)
            ? commute.learning_preferences
            : [],
          dayOverrides: parseCommuteOverrides(commute.day_specific_overrides),
        }
      : emptyTravelRoutine();

    const studyData: StudyPreferencesData = study
      ? {
          dailyStudyTargetMinutes: Number(study.daily_study_target_minutes),
          sessionDurationMinutes: Number(study.session_duration_minutes),
          breakDurationMinutes: Number(study.break_duration_minutes),
          preferredStudyTime: study.preferred_study_time,
          learningMethods: Array.isArray(study.learning_methods)
            ? study.learning_methods
            : [],
          academicPriorities: Array.isArray(study.academic_priorities)
            ? study.academic_priorities
            : [],
          weekendPreferences:
            study.weekend_preferences &&
            typeof study.weekend_preferences === "object"
              ? {
                  mode:
                    (study.weekend_preferences.mode as StudyPreferencesData["weekendPreferences"]["mode"]) ??
                    "lighter",
                  targetMinutes: Number(
                    study.weekend_preferences.targetMinutes ?? 60,
                  ),
                }
              : { mode: "lighter", targetMinutes: 60 },
          energyBasedPlanningEnabled: Boolean(
            study.energy_based_planning_enabled,
          ),
        }
      : emptyStudyPreferences();

    const notifDefaults = defaultNotifications(
      student?.timezone && student.timezone !== "UTC"
        ? student.timezone
        : "UTC",
    );

    const savedByCat = new Map<NotificationCategory, Record<string, unknown>>();
    for (const row of notifPrefs) {
      if (row && typeof row.category === "string") {
        savedByCat.set(row.category as NotificationCategory, row);
      }
    }

    const categories: NotificationCategoryPreference[] =
      NOTIFICATION_CATEGORY_META.map((meta) => {
        const row = savedByCat.get(meta.category);
        if (!row) {
          return {
            category: meta.category,
            enabled: false,
            preferredTime: meta.suggestedTime,
            applicableDays: ALL_WEEKDAYS,
            schedulingPreference: meta.defaultScheduling,
          };
        }
        return {
          category: meta.category,
          enabled: Boolean(row.enabled),
          preferredTime:
            normalizeTimeString(String(row.preferred_time ?? "")) ||
            meta.suggestedTime,
          applicableDays: parseWeekdayArray(row.applicable_days, ALL_WEEKDAYS),
          schedulingPreference:
            (row.scheduling_preference as NotificationCategoryPreference["schedulingPreference"]) ||
            meta.defaultScheduling,
        };
      });

    const notificationsData: NotificationsData = {
      settings: notifSettings
        ? {
            globallyEnabled: Boolean(notifSettings.globally_enabled),
            quietHoursEnabled: Boolean(notifSettings.quiet_hours_enabled),
            quietHoursStart:
              normalizeTimeString(notifSettings.quiet_hours_start) || "22:30",
            quietHoursEnd:
              normalizeTimeString(notifSettings.quiet_hours_end) || "06:00",
            timezone: notifSettings.timezone || "UTC",
            frequency: notifSettings.frequency_preferences || "balanced",
          }
        : notifDefaults.settings,
      categories,
    };

    const timetable: TimetablePrepData = {
      preference: progress?.timetable_setup_preference ?? "",
      hasTimetableImage: Boolean(progress?.has_timetable_image),
    };

    const completedSteps: number[] = Array.isArray(progress?.completed_steps)
      ? Array.from(
          new Set(
            (progress.completed_steps as unknown[]).map((v) => Number(v)),
          ),
        )
          .filter((n) => n >= 1 && n <= 7)
          .sort((a, b) => a - b)
      : [];

    const rawCurrentStep = Number(progress?.current_step ?? 1);
    const currentStep =
      rawCurrentStep >= 1 && rawCurrentStep <= 8 ? rawCurrentStep : 1;

    return {
      state: {
        userId: user.id,
        email: user.email ?? "",
        onboardingCompleted: Boolean(profile?.onboarding_completed),
        progress: {
          currentStep,
          completedSteps,
          status: progress?.status ?? "not_started",
          completedAt: progress?.completed_at ?? null,
        },
        personal,
        academic,
        routine: routineData,
        commute: commuteData,
        study: studyData,
        notifications: notificationsData,
        timetable,
      },
    };
  } catch {
    return {
      error:
        "We encountered an unexpected error while loading your onboarding profile.",
    };
  }
}

async function advanceOnboardingProgress(
  client: SupabaseClient,
  userId: string,
  step: number,
  extra?: {
    timetableSetupPreference?: TimetablePrepData["preference"];
    hasTimetableImage?: boolean;
  },
): Promise<{ nextStep?: number; error?: string }> {
  const { data: existing, error: fetchError } = await client
    .from("onboarding_progress")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (fetchError) {
    return { error: "Could not read onboarding progress." };
  }

  const prevCompleted: number[] = Array.isArray(existing?.completed_steps)
    ? existing.completed_steps.map(Number)
    : [];
  const mergedCompleted = Array.from(new Set([...prevCompleted, step]))
    .filter((n) => n >= 1 && n <= 7)
    .sort((a, b) => a - b);

  const isAlreadyCompleted = existing?.status === "completed";
  const nextStep = Math.min(8, step + 1);
  const persistedCurrentStep = isAlreadyCompleted
    ? 8
    : Math.min(8, Math.max(Number(existing?.current_step ?? 1), nextStep));

  const payload: Record<string, unknown> = {
    user_id: userId,
    current_step: persistedCurrentStep,
    completed_steps: mergedCompleted,
    status: isAlreadyCompleted ? "completed" : "in_progress",
  };

  if (extra?.timetableSetupPreference !== undefined) {
    payload.timetable_setup_preference = extra.timetableSetupPreference || null;
  }
  if (extra?.hasTimetableImage !== undefined) {
    payload.has_timetable_image = extra.hasTimetableImage;
  }

  const { error: upsertError } = await client
    .from("onboarding_progress")
    .upsert(payload, { onConflict: "user_id" });

  if (upsertError) {
    return { error: "Could not update onboarding progress." };
  }

  return { nextStep };
}

export async function saveStep1(
  client: SupabaseClient,
  userId: string,
  payload: { fullName: unknown; preferredName: unknown; preferredLanguage: unknown },
) {
  const check = validateStep1(payload);
  if (!check.ok || !check.data) return check;

  const { error: profileErr } = await client
    .from("profiles")
    .update({ full_name: check.data.fullName })
    .eq("id", userId);
  if (profileErr) {
    return { ok: false, error: "Could not save your name to your profile." };
  }

  const { error: studentErr } = await client.from("student_profiles").upsert(
    {
      user_id: userId,
      preferred_name: check.data.preferredName,
      preferred_language: check.data.preferredLanguage,
    },
    { onConflict: "user_id" },
  );
  if (studentErr) {
    return {
      ok: false,
      error: "Could not save your personal preferences. Please try again.",
    };
  }

  const prog = await advanceOnboardingProgress(client, userId, 1);
  if (prog.error) return { ok: false, error: prog.error };
  return { ok: true, nextStep: prog.nextStep };
}

export async function saveStep2(
  client: SupabaseClient,
  userId: string,
  payload: {
    institutionName: unknown;
    degree: unknown;
    department: unknown;
    academicYear: unknown;
    semester: unknown;
    section: unknown;
  },
) {
  const check = validateStep2(payload);
  if (!check.ok || !check.data) return check;

  const { data: existingStudent, error: checkErr } = await client
    .from("student_profiles")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();

  if (checkErr || !existingStudent) {
    return {
      ok: false,
      error: "Please complete and save Step 1 (Personal Introduction) first.",
    };
  }

  const { error } = await client
    .from("student_profiles")
    .update({
      institution_name: check.data.institutionName,
      degree: check.data.degree,
      department: check.data.department,
      academic_year: check.data.academicYear,
      semester: check.data.semester,
      section: check.data.section,
    })
    .eq("user_id", userId);

  if (error) {
    return {
      ok: false,
      error: "Could not save your academic details. Please try again.",
    };
  }

  const prog = await advanceOnboardingProgress(client, userId, 2);
  if (prog.error) return { ok: false, error: prog.error };
  return { ok: true, nextStep: prog.nextStep };
}

export async function saveStep3(
  client: SupabaseClient,
  userId: string,
  payload: unknown,
) {
  const check = validateStep3(payload);
  if (!check.ok || !check.data) return check;

  const { error } = await client.from("daily_routines").upsert(
    {
      user_id: userId,
      wake_up_time: check.data.wakeUpTime,
      bedtime: check.data.bedtime,
      college_start_time: check.data.collegeStartTime,
      college_end_time: check.data.collegeEndTime,
      breakfast_time: check.data.breakfastTime || null,
      lunch_time: check.data.lunchTime || null,
      dinner_time: check.data.dinnerTime || null,
      after_college_rest_minutes: check.data.afterCollegeRestMinutes,
      working_days: check.data.workingDays,
      day_specific_overrides: check.data.dayOverrides,
    },
    { onConflict: "user_id" },
  );

  if (error) {
    return {
      ok: false,
      error: "Could not save your daily routine. Please try again.",
    };
  }

  const prog = await advanceOnboardingProgress(client, userId, 3);
  if (prog.error) return { ok: false, error: prog.error };
  return { ok: true, nextStep: prog.nextStep };
}

export async function saveStep4(
  client: SupabaseClient,
  userId: string,
  payload: unknown,
) {
  const { data: routineRow, error: routineErr } = await client
    .from("daily_routines")
    .select("working_days")
    .eq("user_id", userId)
    .maybeSingle();

  if (routineErr || !routineRow) {
    return {
      ok: false,
      error: "Save your daily routine (Step 3) before saving your travel routine.",
    };
  }

  const workingDays = parseWeekdayArray(routineRow.working_days, []);
  const check = validateStep4(payload, workingDays);
  if (!check.ok || !check.data) return check;

  const isNone = check.data.travelMethod === "none";
  const { error } = await client.from("commute_preferences").upsert(
    {
      user_id: userId,
      travel_method: check.data.travelMethod,
      morning_departure: isNone ? null : check.data.morningDeparture,
      morning_arrival: isNone ? null : check.data.morningArrival,
      evening_departure: isNone ? null : check.data.eveningDeparture,
      evening_arrival: isNone ? null : check.data.eveningArrival,
      learning_preferences: check.data.learningPreferences,
      day_specific_overrides: isNone ? {} : check.data.dayOverrides,
    },
    { onConflict: "user_id" },
  );

  if (error) {
    return {
      ok: false,
      error: "Could not save your travel routine. Please try again.",
    };
  }

  const prog = await advanceOnboardingProgress(client, userId, 4);
  if (prog.error) return { ok: false, error: prog.error };
  return { ok: true, nextStep: prog.nextStep };
}

export async function saveStep5(
  client: SupabaseClient,
  userId: string,
  payload: unknown,
) {
  const check = validateStep5(payload);
  if (!check.ok || !check.data) return check;

  const { error } = await client.from("study_preferences").upsert(
    {
      user_id: userId,
      daily_study_target_minutes: check.data.dailyStudyTargetMinutes,
      session_duration_minutes: check.data.sessionDurationMinutes,
      break_duration_minutes: check.data.breakDurationMinutes,
      preferred_study_time: check.data.preferredStudyTime,
      learning_methods: check.data.learningMethods,
      academic_priorities: check.data.academicPriorities,
      weekend_preferences: check.data.weekendPreferences,
      energy_based_planning_enabled: check.data.energyBasedPlanningEnabled,
    },
    { onConflict: "user_id" },
  );

  if (error) {
    return {
      ok: false,
      error: "Could not save your study preferences. Please try again.",
    };
  }

  const prog = await advanceOnboardingProgress(client, userId, 5);
  if (prog.error) return { ok: false, error: prog.error };
  return { ok: true, nextStep: prog.nextStep };
}

export async function saveStep6(
  client: SupabaseClient,
  userId: string,
  payload: unknown,
) {
  const check = validateStep6(payload);
  if (!check.ok || !check.data) return check;

  const { settings, categories } = check.data;

  const { error: tzErr } = await client
    .from("student_profiles")
    .update({ timezone: settings.timezone })
    .eq("user_id", userId);
  if (tzErr) {
    return {
      ok: false,
      error: "Could not update your timezone preference.",
    };
  }

  const { error: settingsErr } = await client
    .from("notification_settings")
    .upsert(
      {
        user_id: userId,
        globally_enabled: settings.globallyEnabled,
        quiet_hours_enabled: settings.quietHoursEnabled,
        quiet_hours_start: settings.quietHoursStart,
        quiet_hours_end: settings.quietHoursEnd,
        timezone: settings.timezone,
        frequency_preferences: settings.frequency,
      },
      { onConflict: "user_id" },
    );

  if (settingsErr) {
    return {
      ok: false,
      error: "Could not save global notification settings. Please try again.",
    };
  }

  const rows = categories.map((cat) => ({
    user_id: userId,
    category: cat.category,
    enabled: cat.enabled,
    preferred_time: cat.preferredTime,
    applicable_days: cat.applicableDays,
    scheduling_preference: cat.schedulingPreference,
  }));

  const { error: catsErr } = await client
    .from("notification_preferences")
    .upsert(rows, { onConflict: "user_id,category" });

  if (catsErr) {
    return {
      ok: false,
      error: "Could not save notification category preferences. Please try again.",
    };
  }

  const prog = await advanceOnboardingProgress(client, userId, 6);
  if (prog.error) return { ok: false, error: prog.error };
  return { ok: true, nextStep: prog.nextStep };
}

export async function saveStep7(
  client: SupabaseClient,
  userId: string,
  payload: unknown,
) {
  const check = validateStep7(payload);
  if (!check.ok || !check.data) return check;

  const prog = await advanceOnboardingProgress(client, userId, 7, {
    timetableSetupPreference: check.data.preference,
    hasTimetableImage: check.data.hasTimetableImage,
  });

  if (prog.error) return { ok: false, error: prog.error };
  return { ok: true, nextStep: prog.nextStep };
}

export async function completeOnboarding(
  client: SupabaseClient,
  user: User,
) {
  const loaded = await loadOnboardingState(client, user);
  if (loaded.error || !loaded.state) {
    return {
      ok: false,
      error:
        loaded.error ??
        "Could not verify your saved onboarding details before finishing.",
    };
  }

  const { state } = loaded;
  const s1 = validateStep1(state.personal);
  const s2 = validateStep2(state.academic);
  const s3 = validateStep3(state.routine);
  const s4 = validateStep4(state.commute, state.routine.workingDays);
  const s5 = validateStep5(state.study);
  const s6 = validateStep6(state.notifications);
  const s7 = validateStep7(state.timetable);

  if (!s1.ok || !s2.ok || !s3.ok || !s4.ok || !s5.ok || !s6.ok || !s7.ok) {
    return {
      ok: false,
      error:
        "Some required steps still need valid details before setup can be finalized.",
    };
  }

  const { data, error } = await client.rpc("complete_student_onboarding");
  if (error || data !== true) {
    return {
      ok: false,
      error:
        "We could not finalize onboarding in the database right now. Your saved answers are safe—please try again.",
    };
  }

  return { ok: true, completed: true };
}
