import {
  isValidUuid,
  requireTimetableApiUser,
  timetableApiError,
  timetableApiOk,
} from "../../../../../../lib/timetable/apiAuth";

export async function POST(
  _request: Request,
  context: { params: Promise<{ jobId: string }> },
) {
  const auth = await requireTimetableApiUser();
  if (!auth) {
    return timetableApiError(401, "unauthorized", "Authentication required.");
  }

  const { jobId } = await context.params;
  if (!isValidUuid(jobId)) {
    return timetableApiError(400, "invalid-job-id", "Valid jobId is required.");
  }

  const { client, user } = auth;
  const { data: existing } = await client
    .from("timetable_extraction_jobs")
    .select("id, processing_status")
    .eq("id", jobId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!existing) {
    return timetableApiError(404, "not-found", "Extraction job not found.");
  }

  if (existing.processing_status === "cancelled") {
    return timetableApiOk({ jobId, status: "cancelled" });
  }

  const { error } = await client
    .from("timetable_extraction_jobs")
    .update({
      processing_status: "cancelled",
      completed_at: new Date().toISOString(),
    })
    .eq("id", jobId)
    .eq("user_id", user.id);

  if (error) {
    return timetableApiError(
      500,
      "database-error",
      "Could not cancel extraction job.",
    );
  }

  return timetableApiOk({ jobId, status: "cancelled" });
}
