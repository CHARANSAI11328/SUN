import {
  requireTimetableApiUser,
  serviceResultResponse,
  timetableApiError,
} from "../../../../lib/timetable/apiAuth";
import {
  listUserVersions,
  saveDraftOrConfirm,
} from "../../../../lib/timetable/serverRepository";
import type { TimetableDraft } from "../../../../lib/timetable/types";

export async function GET() {
  const auth = await requireTimetableApiUser();
  if (!auth) {
    return timetableApiError(401, "unauthorized", "Authentication required.");
  }

  const result = await listUserVersions(auth.client, auth.user.id);
  return serviceResultResponse(result);
}

export async function POST(request: Request) {
  const auth = await requireTimetableApiUser();
  if (!auth) {
    return timetableApiError(401, "unauthorized", "Authentication required.");
  }

  let body: { mode?: "draft" | "confirm"; draft?: TimetableDraft };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return timetableApiError(400, "invalid-payload", "Invalid JSON payload.");
  }

  const mode = body.mode === "confirm" ? "confirm" : "draft";
  if (!body.draft || typeof body.draft !== "object") {
    return timetableApiError(400, "validation", "Timetable draft is required.");
  }

  const result = await saveDraftOrConfirm(
    auth.client,
    auth.user.id,
    body.draft,
    mode,
  );
  return serviceResultResponse(result, mode === "confirm" ? 200 : 201);
}
