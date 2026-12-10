import {
  isValidUuid,
  requireTimetableApiUser,
  timetableApiError,
  timetableApiOk,
} from "../../../../../../lib/timetable/apiAuth";
import { hydrateVersion } from "../../../../../../lib/timetable/serverRepository";
import { validateTimetableDraft } from "../../../../../../lib/timetable/validation";
import type { TimetableException } from "../../../../../../lib/timetable/types";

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

  let body: { exceptions?: TimetableException[] };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return timetableApiError(400, "invalid-payload", "Invalid JSON payload.");
  }

  const exceptions = Array.isArray(body.exceptions) ? body.exceptions : [];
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
  const issues = validateTimetableDraft(
    {
      id: hydrated.id,
      name: hydrated.name,
      source: hydrated.source,
      effectiveFrom: hydrated.effectiveFrom,
      entries: hydrated.entries,
      exceptions,
    },
    "draft",
  ).filter((i) => i.severity === "error");

  if (issues.length > 0) {
    return timetableApiError(400, "validation", issues[0].message, {
      issues,
    });
  }

  const { error: delErr } = await client
    .from("timetable_exceptions")
    .delete()
    .eq("timetable_version_id", versionId)
    .eq("user_id", user.id);

  if (delErr) {
    return timetableApiError(500, "unavailable", "Could not update exceptions.");
  }

  if (exceptions.length > 0) {
    const rows = exceptions.map((ex) => ({
      user_id: user.id,
      timetable_version_id: versionId,
      exception_date: ex.date,
      exception_type: ex.kind,
      affected_entry_id:
        ex.entryId && isValidUuid(ex.entryId) ? ex.entryId : null,
      replacement_details: ex.replacement ?? null,
      reason: ex.note?.trim() || null,
    }));

    const { error: insErr } = await client
      .from("timetable_exceptions")
      .insert(rows);

    if (insErr) {
      return timetableApiError(500, "unavailable", "Could not save exceptions.");
    }
  }

  const updated = await hydrateVersion(client, user.id, versionRow);
  return timetableApiOk(updated.exceptions);
}
