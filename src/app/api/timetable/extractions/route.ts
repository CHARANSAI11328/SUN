import {
  isValidUuid,
  requireTimetableApiUser,
  timetableApiError,
  timetableApiOk,
} from "../../../../lib/timetable/apiAuth";

export async function POST(request: Request) {
  const auth = await requireTimetableApiUser();
  if (!auth) {
    return timetableApiError(401, "unauthorized", "Authentication required.");
  }

  let body: { imageId?: string };
  try {
    body = (await request.json()) as { imageId?: string };
  } catch {
    return timetableApiError(400, "invalid-payload", "Invalid JSON payload.");
  }

  const imageId = body.imageId;
  if (!isValidUuid(imageId)) {
    return timetableApiError(400, "invalid-image-id", "Valid imageId is required.");
  }

  const { client, user } = auth;
  const { data: existing, error: fetchError } = await client
    .from("timetable_extraction_jobs")
    .select("id, processing_status")
    .eq("id", imageId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchError || !existing) {
    return timetableApiError(404, "not-found", "Uploaded timetable image not found.");
  }

  const { error: updateError } = await client
    .from("timetable_extraction_jobs")
    .update({
      processing_status: "running",
      error_details: null,
      completed_at: null,
    })
    .eq("id", imageId)
    .eq("user_id", user.id);

  if (updateError) {
    return timetableApiError(
      500,
      "database-error",
      "Could not start extraction job.",
    );
  }

  return timetableApiOk({ jobId: imageId });
}
