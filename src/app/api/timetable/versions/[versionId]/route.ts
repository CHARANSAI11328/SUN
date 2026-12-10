import {
  isValidUuid,
  requireTimetableApiUser,
  serviceResultResponse,
  timetableApiError,
  timetableApiOk,
} from "../../../../../lib/timetable/apiAuth";
import { manageUserVersion } from "../../../../../lib/timetable/serverRepository";

export async function PATCH(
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

  let body: {
    action?: "activate" | "archive" | "effective-date";
    effectiveFrom?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return timetableApiError(400, "invalid-payload", "Invalid JSON payload.");
  }

  if (
    body.action !== "activate" &&
    body.action !== "archive" &&
    body.action !== "effective-date"
  ) {
    return timetableApiError(400, "validation", "Unsupported version action.");
  }

  const result = await manageUserVersion(
    auth.client,
    auth.user.id,
    versionId,
    body.action,
    body.effectiveFrom,
  );
  return serviceResultResponse(result);
}

export async function DELETE(
  _request: Request,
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

  const { client, user } = auth;
  const { data: version } = await client
    .from("timetable_versions")
    .select("id, status")
    .eq("id", versionId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!version) {
    return timetableApiError(404, "not-found", "Timetable version not found.");
  }

  if (version.status !== "draft") {
    return timetableApiError(
      400,
      "validation",
      "Only draft timetable versions can be deleted. Archive active versions instead.",
    );
  }

  const { error } = await client
    .from("timetable_versions")
    .delete()
    .eq("id", versionId)
    .eq("user_id", user.id);

  if (error) {
    return timetableApiError(
      500,
      "unavailable",
      "Could not delete timetable draft.",
    );
  }

  return timetableApiOk({ deleted: true });
}
