import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, dateInZone, minutes, scheduleForDate, weekdayOf } from "./logic";
import {
  deterministicSubjectColor,
  isIsoDate,
  normalizeHHMM,
  sanitizeDraft,
  validateTimetableDraft,
} from "./validation";
import type {
  ConfirmedTimetable,
  ScheduleData,
  ServiceResult,
  SubjectColor,
  TimetableDraft,
  TimetableEntry,
  TimetableException,
  TimetableSummary,
  TimetableVersion,
  Weekday,
} from "./types";

function isUuid(value: string | undefined): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value,
    )
  );
}

function nowHHMMInZone(timezone?: string): string {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone || "UTC",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date());
  } catch {
    return new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date());
  }
}

async function getAcademicContext(
  client: SupabaseClient,
  userId: string,
): Promise<{
  academicYear: string;
  semester: string;
  timezone: string;
}> {
  const { data } = await client
    .from("student_profiles")
    .select("academic_year, semester, timezone")
    .eq("user_id", userId)
    .maybeSingle();

  return {
    academicYear: data?.academic_year ?? "",
    semester: data?.semester ?? "",
    timezone: data?.timezone ?? "UTC",
  };
}

export async function hydrateVersion(
  client: SupabaseClient,
  userId: string,
  versionRow: Record<string, unknown>,
): Promise<TimetableVersion> {
  const versionId = String(versionRow.id);
  const [entriesRes, exceptionsRes] = await Promise.all([
    client
      .from("timetable_entries")
      .select(
        "id, weekday, period_number, start_time, end_time, faculty_name, room, session_type, notes, verification_status, subjects(id, name, subject_code, color)",
      )
      .eq("timetable_version_id", versionId)
      .eq("user_id", userId)
      .order("weekday", { ascending: true })
      .order("start_time", { ascending: true }),
    client
      .from("timetable_exceptions")
      .select(
        "id, exception_date, exception_type, affected_entry_id, replacement_details, reason",
      )
      .eq("timetable_version_id", versionId)
      .eq("user_id", userId)
      .order("exception_date", { ascending: true }),
  ]);

  if (entriesRes.error) throw new Error(entriesRes.error.message);
  if (exceptionsRes.error) throw new Error(exceptionsRes.error.message);

  const entries: TimetableEntry[] = (entriesRes.data ?? []).map((row) => {
    const subjRaw = Array.isArray(row.subjects) ? row.subjects[0] : row.subjects;
    const sessionType = row.session_type as TimetableEntry["sessionType"];
    const fallbackName =
      sessionType === "break"
        ? "Break"
        : sessionType === "free"
          ? "Free period"
          : "Class";

    const subjectName = subjRaw?.name ?? fallbackName;
    return {
      id: String(row.id),
      weekday: Number(row.weekday) as Weekday,
      period: row.period_number === null ? null : Number(row.period_number),
      subject: {
        id: subjRaw?.id ? String(subjRaw.id) : String(row.id),
        name: subjectName,
        ...(subjRaw?.subject_code ? { code: String(subjRaw.subject_code) } : {}),
        color: (subjRaw?.color as SubjectColor) || deterministicSubjectColor(subjectName),
      },
      faculty: String(row.faculty_name ?? ""),
      room: String(row.room ?? ""),
      startTime: normalizeHHMM(String(row.start_time)),
      endTime: normalizeHHMM(String(row.end_time)),
      sessionType,
      ...(row.notes ? { notes: String(row.notes) } : {}),
      status: "scheduled",
    };
  });

  const exceptions: TimetableException[] = (exceptionsRes.data ?? []).map(
    (ex) => ({
      id: String(ex.id),
      date: String(ex.exception_date),
      kind: ex.exception_type as TimetableException["kind"],
      ...(ex.affected_entry_id
        ? { entryId: String(ex.affected_entry_id) }
        : {}),
      ...(ex.replacement_details
        ? { replacement: ex.replacement_details as TimetableEntry }
        : {}),
      note: String(ex.reason ?? ""),
    }),
  );

  return {
    id: versionId,
    name: String(versionRow.title ?? ""),
    effectiveFrom: versionRow.effective_from
      ? String(versionRow.effective_from)
      : "",
    entries,
    exceptions,
    source: versionRow.source_type === "image" ? "image" : "manual",
    status: versionRow.status as TimetableVersion["status"],
    updatedAt: String(versionRow.updated_at),
  };
}

export function computeTimetableSummary(
  version: TimetableVersion,
  timezone?: string,
): TimetableSummary {
  const academicEntries = version.entries.filter(
    (e) => e.sessionType !== "break" && e.sessionType !== "free",
  );
  const uniqueSubjects = new Set(
    academicEntries.map((e) => e.subject.name.trim().toLowerCase()),
  );
  const workingDaysSet = new Set(academicEntries.map((e) => e.weekday));
  const totalMinutes = academicEntries.reduce(
    (sum, e) => sum + Math.max(0, minutes(e.endTime) - minutes(e.startTime)),
    0,
  );

  const today = dateInZone(new Date(), timezone);
  const nowHHMM = nowHHMMInZone(timezone);
  let nextClass: TimetableEntry | null = null;

  for (let offset = 0; offset < 7; offset++) {
    const checkDate = offset === 0 ? today : addDays(today, offset);
    if (version.effectiveFrom && checkDate < version.effectiveFrom) continue;
    const daySchedule = scheduleForDate(
      version.entries,
      version.exceptions,
      checkDate,
    ).filter(
      (e) =>
        e.sessionType !== "break" &&
        e.sessionType !== "free" &&
        e.status !== "cancelled",
    );

    const candidate = daySchedule.find((e) =>
      offset === 0 ? e.startTime > nowHHMM : true,
    );
    if (candidate) {
      nextClass = candidate;
      break;
    }
  }

  return {
    totalSubjects: uniqueSubjects.size,
    weeklyClasses: academicEntries.length,
    workingDays: workingDaysSet.size,
    academicHours: Number((totalMinutes / 60).toFixed(1)),
    nextClass,
  };
}

async function resolveSubjectIds(
  client: SupabaseClient,
  userId: string,
  entries: TimetableEntry[],
  academicYear: string,
  semester: string,
): Promise<Map<string, string>> {
  const { data: existing } = await client
    .from("subjects")
    .select("id, name, subject_code, color")
    .eq("user_id", userId)
    .is("archived_at", null);

  const byKey = new Map<string, { id: string; color: string }>();
  for (const s of existing ?? []) {
    const key = `${String(s.name).trim().toLowerCase()}::${String(s.subject_code ?? "").trim().toLowerCase()}`;
    byKey.set(key, { id: String(s.id), color: String(s.color) });
  }

  const entrySubjectMap = new Map<string, string>();
  for (const entry of entries) {
    if (entry.sessionType === "break" || entry.sessionType === "free") {
      continue;
    }
    const name = entry.subject.name.trim();
    const code = (entry.subject.code ?? "").trim();
    const key = `${name.toLowerCase()}::${code.toLowerCase()}`;

    const found = byKey.get(key);
    if (found) {
      if (found.color !== entry.subject.color) {
        await client
          .from("subjects")
          .update({
            color: entry.subject.color,
            ...(entry.faculty ? { faculty_name: entry.faculty } : {}),
          })
          .eq("id", found.id)
          .eq("user_id", userId);
      }
      entrySubjectMap.set(entry.id, found.id);
    } else {
      const { data: inserted, error } = await client
        .from("subjects")
        .insert({
          user_id: userId,
          name,
          subject_code: code,
          faculty_name: entry.faculty,
          color: entry.subject.color,
          academic_year: academicYear,
          semester,
        })
        .select("id")
        .single();

      if (error || !inserted) {
        throw new Error("Could not create subject record.");
      }
      byKey.set(key, { id: String(inserted.id), color: entry.subject.color });
      entrySubjectMap.set(entry.id, String(inserted.id));
    }
  }

  return entrySubjectMap;
}

export async function saveDraftOrConfirm(
  client: SupabaseClient,
  userId: string,
  rawDraft: TimetableDraft,
  mode: "draft" | "confirm",
): Promise<ServiceResult<TimetableVersion | ConfirmedTimetable>> {
  const sanitized = sanitizeDraft(rawDraft);
  const issues = validateTimetableDraft(sanitized, mode);
  const errors = issues.filter((i) => i.severity === "error");

  if (errors.length > 0) {
    return {
      ok: false,
      code: "validation",
      message: errors[0].message,
      issues,
    };
  }

  const academic = await getAcademicContext(client, userId);

  let targetVersionId: string | null = null;
  if (isUuid(sanitized.id)) {
    const { data: existingVersion } = await client
      .from("timetable_versions")
      .select("id, status")
      .eq("id", sanitized.id)
      .eq("user_id", userId)
      .maybeSingle();

    if (!existingVersion) {
      return {
        ok: false,
        code: "unavailable",
        message: "Timetable version could not be found for your account.",
      };
    }

    // Never mutate an active version into a partial draft; clone a new draft if saving draft on active
    if (mode === "draft" && existingVersion.status === "active") {
      targetVersionId = null;
    } else {
      targetVersionId = String(existingVersion.id);
    }
  }

  const title =
    sanitized.name ||
    (sanitized.source === "image" ? "Extracted timetable draft" : "Manual timetable draft");

  if (targetVersionId) {
    const { error: updErr } = await client
      .from("timetable_versions")
      .update({
        title,
        effective_from: sanitized.effectiveFrom || null,
        source_type: sanitized.source,
        academic_year: academic.academicYear,
        semester: academic.semester,
      })
      .eq("id", targetVersionId)
      .eq("user_id", userId);

    if (updErr) {
      return {
        ok: false,
        code: "unavailable",
        message: "Could not update timetable version.",
      };
    }
  } else {
    const { data: created, error: createErr } = await client
      .from("timetable_versions")
      .insert({
        user_id: userId,
        title,
        status: "draft",
        effective_from: sanitized.effectiveFrom || null,
        source_type: sanitized.source,
        academic_year: academic.academicYear,
        semester: academic.semester,
      })
      .select("id")
      .single();

    if (createErr || !created) {
      return {
        ok: false,
        code: "unavailable",
        message: "Could not create timetable version.",
      };
    }
    targetVersionId = String(created.id);
  }

  try {
    const subjectMap = await resolveSubjectIds(
      client,
      userId,
      sanitized.entries,
      academic.academicYear,
      academic.semester,
    );

    // Clear and re-insert entries cleanly, mapping client IDs -> DB UUIDs
    await client
      .from("timetable_entries")
      .delete()
      .eq("timetable_version_id", targetVersionId)
      .eq("user_id", userId);

    const entryIdMap = new Map<string, string>();
    if (sanitized.entries.length > 0) {
      const entryRows = sanitized.entries.map((e) => {
        const dbId = isUuid(e.id) ? e.id : crypto.randomUUID();
        entryIdMap.set(e.id, dbId);
        return {
          id: dbId,
          user_id: userId,
          timetable_version_id: targetVersionId,
          subject_id: subjectMap.get(e.id) ?? null,
          weekday: e.weekday,
          period_number: e.period,
          start_time: e.startTime,
          end_time: e.endTime,
          faculty_name: e.faculty,
          room: e.room,
          session_type: e.sessionType,
          notes: e.notes ?? "",
          verification_status: mode === "confirm" ? "confirmed" : "needs_review",
        };
      });

      const { error: entriesErr } = await client
        .from("timetable_entries")
        .insert(entryRows);
      if (entriesErr) throw new Error(entriesErr.message);
    }

    await client
      .from("timetable_exceptions")
      .delete()
      .eq("timetable_version_id", targetVersionId)
      .eq("user_id", userId);

    if (sanitized.exceptions.length > 0) {
      const exceptionRows = sanitized.exceptions.map((ex) => ({
        id: isUuid(ex.id) ? ex.id : crypto.randomUUID(),
        user_id: userId,
        timetable_version_id: targetVersionId,
        exception_date: ex.date,
        exception_type: ex.kind,
        affected_entry_id: ex.entryId
          ? (entryIdMap.get(ex.entryId) ?? ex.entryId)
          : null,
        replacement_details: ex.replacement ?? null,
        reason: ex.note,
      }));

      const { error: exErr } = await client
        .from("timetable_exceptions")
        .insert(exceptionRows);
      if (exErr) throw new Error(exErr.message);
    }

    if (mode === "confirm") {
      const { data: activated, error: actErr } = await client.rpc(
        "activate_timetable_version",
        {
          p_version_id: targetVersionId,
          p_effective_from: sanitized.effectiveFrom || null,
        },
      );
      if (actErr || activated !== true) {
        return {
          ok: false,
          code: "unavailable",
          message:
            actErr?.message || "Could not activate confirmed timetable.",
        };
      }
    }

    const { data: finalVersionRow, error: fetchErr } = await client
      .from("timetable_versions")
      .select("*")
      .eq("id", targetVersionId)
      .eq("user_id", userId)
      .single();

    if (fetchErr || !finalVersionRow) {
      return {
        ok: false,
        code: "unavailable",
        message: "Saved timetable could not be reloaded.",
      };
    }

    const version = await hydrateVersion(client, userId, finalVersionRow);
    if (mode === "confirm") {
      const summary = computeTimetableSummary(version, academic.timezone);
      return { ok: true, data: { version, summary } };
    }
    return { ok: true, data: version };
  } catch (e) {
    return {
      ok: false,
      code: "unavailable",
      message:
        e instanceof Error
          ? e.message
          : "Could not save your timetable right now.",
    };
  }
}

export async function getActiveVersion(
  client: SupabaseClient,
  userId: string,
): Promise<TimetableVersion | null> {
  const { data: versionRow, error } = await client
    .from("timetable_versions")
    .select("*")
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!versionRow) return null;
  return hydrateVersion(client, userId, versionRow);
}

export async function getDailySchedule(
  client: SupabaseClient,
  userId: string,
  date: string,
): Promise<ServiceResult<ScheduleData>> {
  if (!isIsoDate(date)) {
    return {
      ok: false,
      code: "validation",
      message: "Provide a valid calendar date (YYYY-MM-DD).",
    };
  }
  try {
    const version = await getActiveVersion(client, userId);
    if (!version) {
      return { ok: true, data: { entries: [], exceptions: [], version: null } };
    }
    const targetDay = weekdayOf(date);
    const entries = version.entries.filter((e) => e.weekday === targetDay);
    const exceptions = version.exceptions.filter((ex) => ex.date === date);
    return { ok: true, data: { entries, exceptions, version } };
  } catch {
    return {
      ok: false,
      code: "unavailable",
      message: "Could not load daily schedule right now.",
    };
  }
}

export async function getWeeklySchedule(
  client: SupabaseClient,
  userId: string,
  weekStart: string,
): Promise<ServiceResult<ScheduleData>> {
  if (!isIsoDate(weekStart)) {
    return {
      ok: false,
      code: "validation",
      message: "Provide a valid week start date (YYYY-MM-DD).",
    };
  }
  try {
    const version = await getActiveVersion(client, userId);
    if (!version) {
      return { ok: true, data: { entries: [], exceptions: [], version: null } };
    }
    const weekEnd = addDays(weekStart, 6);
    const exceptions = version.exceptions.filter(
      (ex) => ex.date >= weekStart && ex.date <= weekEnd,
    );
    return {
      ok: true,
      data: { entries: version.entries, exceptions, version },
    };
  } catch {
    return {
      ok: false,
      code: "unavailable",
      message: "Could not load weekly schedule right now.",
    };
  }
}

export async function getClassDetails(
  client: SupabaseClient,
  userId: string,
  entryId: string,
): Promise<ServiceResult<TimetableEntry>> {
  if (!isUuid(entryId)) {
    return { ok: false, code: "validation", message: "Invalid class ID." };
  }
  const { data: row, error } = await client
    .from("timetable_entries")
    .select(
      "id, weekday, period_number, start_time, end_time, faculty_name, room, session_type, notes, subjects(id, name, subject_code, color)",
    )
    .eq("id", entryId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error || !row) {
    return {
      ok: false,
      code: "unavailable",
      message: "Class entry could not be found.",
    };
  }

  const subjRaw = Array.isArray(row.subjects) ? row.subjects[0] : row.subjects;
  const sessionType = row.session_type as TimetableEntry["sessionType"];
  const subjectName =
    subjRaw?.name ?? (sessionType === "break" ? "Break" : "Class");

  return {
    ok: true,
    data: {
      id: String(row.id),
      weekday: Number(row.weekday) as Weekday,
      period: row.period_number === null ? null : Number(row.period_number),
      subject: {
        id: subjRaw?.id ? String(subjRaw.id) : String(row.id),
        name: subjectName,
        ...(subjRaw?.subject_code ? { code: String(subjRaw.subject_code) } : {}),
        color:
          (subjRaw?.color as SubjectColor) ||
          deterministicSubjectColor(subjectName),
      },
      faculty: String(row.faculty_name ?? ""),
      room: String(row.room ?? ""),
      startTime: normalizeHHMM(String(row.start_time)),
      endTime: normalizeHHMM(String(row.end_time)),
      sessionType,
      ...(row.notes ? { notes: String(row.notes) } : {}),
      status: "scheduled",
    },
  };
}

export async function listUserVersions(
  client: SupabaseClient,
  userId: string,
): Promise<ServiceResult<TimetableVersion[]>> {
  try {
    const { data: rows, error } = await client
      .from("timetable_versions")
      .select("*")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false });

    if (error) throw new Error(error.message);
    const hydrated = await Promise.all(
      (rows ?? []).map((r) => hydrateVersion(client, userId, r)),
    );
    return { ok: true, data: hydrated };
  } catch {
    return {
      ok: false,
      code: "unavailable",
      message: "Saved timetables could not be loaded.",
    };
  }
}

export async function manageUserVersion(
  client: SupabaseClient,
  userId: string,
  versionId: string,
  action: "activate" | "archive" | "effective-date",
  effectiveFrom?: string,
): Promise<ServiceResult<TimetableVersion>> {
  if (!isUuid(versionId)) {
    return { ok: false, code: "validation", message: "Invalid version ID." };
  }

  if (action === "effective-date") {
    if (!effectiveFrom || !isIsoDate(effectiveFrom)) {
      return {
        ok: false,
        code: "validation",
        message: "Choose a valid effective date (YYYY-MM-DD).",
      };
    }
    const { error } = await client
      .from("timetable_versions")
      .update({ effective_from: effectiveFrom })
      .eq("id", versionId)
      .eq("user_id", userId);
    if (error) {
      return {
        ok: false,
        code: "unavailable",
        message: "Could not update effective date.",
      };
    }
  } else if (action === "archive") {
    const { error } = await client
      .from("timetable_versions")
      .update({ status: "archived" })
      .eq("id", versionId)
      .eq("user_id", userId);
    if (error) {
      return {
        ok: false,
        code: "unavailable",
        message: "Could not archive timetable version.",
      };
    }
  } else if (action === "activate") {
    const { error } = await client.rpc("activate_timetable_version", {
      p_version_id: versionId,
      p_effective_from: effectiveFrom && isIsoDate(effectiveFrom) ? effectiveFrom : null,
    });
    if (error) {
      return {
        ok: false,
        code: "validation",
        message: error.message || "Could not activate timetable version.",
      };
    }
  }

  const { data: updatedRow, error: fetchErr } = await client
    .from("timetable_versions")
    .select("*")
    .eq("id", versionId)
    .eq("user_id", userId)
    .single();

  if (fetchErr || !updatedRow) {
    return {
      ok: false,
      code: "unavailable",
      message: "Updated timetable version could not be reloaded.",
    };
  }

  const version = await hydrateVersion(client, userId, updatedRow);
  return { ok: true, data: version };
}
