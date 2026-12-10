import {
  isValidUuid,
  requireTimetableApiUser,
  timetableApiError,
  timetableApiOk,
} from "../../../../../../lib/timetable/apiAuth";
import {
  deterministicSubjectColor,
  normalizeHHMM,
  validateTimetableDraft,
} from "../../../../../../lib/timetable/validation";
import { hydrateVersion } from "../../../../../../lib/timetable/serverRepository";
import type { TimetableEntry } from "../../../../../../lib/timetable/types";

export async function PUT(
  request: Request,
  context: { params: Promise<{ versionId: string }> },
) {
  const auth = await requireTimetableApiUser();
  if (!auth) {
    return timetableApiError(401, "unauthorized", "Authentication required.");
  }

  const { versionId } = await context.params;
  if (!isValidUuid(versionId)) {
    return timetableApiError(400, "validation", "Invalid versionId.");
  }

  let body: { entry?: TimetableEntry };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return timetableApiError(400, "invalid-payload", "Invalid JSON payload.");
  }

  const entry = body.entry;
  if (!entry || !entry.id) {
    return timetableApiError(400, "validation", "Class entry is required.");
  }

  const { client, user } = auth;
  const { data: versionRow } = await client
    .from("timetable_versions")
    .select("*")
    .eq("id", versionId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!versionRow) {
    return timetableApiError(404, "not-found", "Timetable version not found.");
  }

  const hydrated = await hydrateVersion(client, user.id, versionRow);
  const nextEntries = hydrated.entries.some((e) => e.id === entry.id)
    ? hydrated.entries.map((e) => (e.id === entry.id ? entry : e))
    : [...hydrated.entries, entry];

  const issues = validateTimetableDraft(
    {
      id: hydrated.id,
      name: hydrated.name,
      source: hydrated.source,
      effectiveFrom: hydrated.effectiveFrom,
      entries: nextEntries,
      exceptions: hydrated.exceptions,
    },
    "draft",
  ).filter((i) => i.severity === "error");

  if (issues.length > 0) {
    return timetableApiError(400, "validation", issues[0].message, {
      issues,
    });
  }

  let subjectId: string | null = null;
  if (entry.sessionType !== "break" && entry.sessionType !== "free") {
    const cleanName = entry.subject.name.trim();
    const { data: existingSub } = await client
      .from("subjects")
      .select("id")
      .eq("user_id", user.id)
      .ilike("name", cleanName)
      .maybeSingle();

    if (existingSub?.id) {
      subjectId = String(existingSub.id);
      await client
        .from("subjects")
        .update({
          subject_code: entry.subject.code?.trim() || null,
          faculty_name: entry.faculty.trim() || null,
          color: entry.subject.color,
        })
        .eq("id", subjectId)
        .eq("user_id", user.id);
    } else {
      const { data: createdSub, error: subErr } = await client
        .from("subjects")
        .insert({
          user_id: user.id,
          name: cleanName,
          subject_code: entry.subject.code?.trim() || null,
          faculty_name: entry.faculty.trim() || null,
          color: entry.subject.color || deterministicSubjectColor(cleanName),
          academic_year: String(versionRow.academic_year ?? ""),
          semester: String(versionRow.semester ?? ""),
        })
        .select("id")
        .single();
      if (subErr || !createdSub) {
        return timetableApiError(500, "unavailable", "Could not save subject.");
      }
      subjectId = String(createdSub.id);
    }
  }

  const payload = {
    user_id: user.id,
    timetable_version_id: versionId,
    subject_id: subjectId,
    weekday: entry.weekday,
    period_number: entry.period,
    start_time: normalizeHHMM(entry.startTime),
    end_time: normalizeHHMM(entry.endTime),
    faculty_name: entry.faculty.trim() || null,
    room: entry.room.trim() || null,
    session_type: entry.sessionType,
    notes: entry.notes?.trim() || null,
    verification_status: "confirmed",
  };

  if (isValidUuid(entry.id)) {
    const { data: updated, error } = await client
      .from("timetable_entries")
      .upsert({ id: entry.id, ...payload }, { onConflict: "id" })
      .select("id")
      .single();
    if (error || !updated) {
      return timetableApiError(500, "unavailable", "Could not update class.");
    }
    return timetableApiOk({ ...entry, id: String(updated.id) });
  }

  const { data: inserted, error } = await client
    .from("timetable_entries")
    .insert(payload)
    .select("id")
    .single();

  if (error || !inserted) {
    return timetableApiError(500, "unavailable", "Could not create class.");
  }

  return timetableApiOk({ ...entry, id: String(inserted.id) });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ versionId: string }> },
) {
  const auth = await requireTimetableApiUser();
  if (!auth) {
    return timetableApiError(401, "unauthorized", "Authentication required.");
  }

  const { versionId } = await context.params;
  const { searchParams } = new URL(request.url);
  const entryId = searchParams.get("entryId");

  if (!isValidUuid(versionId) || !isValidUuid(entryId)) {
    return timetableApiError(400, "validation", "Valid versionId and entryId are required.");
  }

  const { client, user } = auth;
  const { error } = await client
    .from("timetable_entries")
    .delete()
    .eq("id", entryId)
    .eq("timetable_version_id", versionId)
    .eq("user_id", user.id);

  if (error) {
    return timetableApiError(500, "unavailable", "Could not delete class.");
  }

  return timetableApiOk({ deleted: true });
}
