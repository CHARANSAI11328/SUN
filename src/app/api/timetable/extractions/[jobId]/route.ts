import {
  isValidUuid,
  requireTimetableApiUser,
  timetableApiError,
  timetableApiOk,
} from "../../../../../lib/timetable/apiAuth";

const TERMINAL_STATUSES = new Set(["completed", "failed", "timed_out"]);

export async function GET(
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
  const { data: job, error } = await client
    .from("timetable_extraction_jobs")
    .select(
      "id, image_path, processing_status, ocr_provider, structured_result, error_details, created_at, completed_at",
    )
    .eq("id", jobId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !job) {
    return timetableApiError(404, "not-found", "Extraction job not found.");
  }

  return timetableApiOk({ job });
}

export async function PATCH(
  request: Request,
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

  let body: {
    status?: string;
    extractedText?: string | null;
    structuredResult?: unknown;
    errorDetails?: string | null;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return timetableApiError(400, "invalid-payload", "Invalid JSON payload.");
  }

  if (!body.status || !TERMINAL_STATUSES.has(body.status)) {
    return timetableApiError(
      400,
      "invalid-status",
      "Status must be completed, failed, or timed_out.",
    );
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

  const boundedText =
    typeof body.extractedText === "string"
      ? body.extractedText.slice(0, 20000)
      : null;

  const { error: updateError } = await client
    .from("timetable_extraction_jobs")
    .update({
      processing_status: body.status,
      extracted_text: boundedText,
      structured_result: body.structuredResult ?? null,
      error_details:
        typeof body.errorDetails === "string"
          ? body.errorDetails.slice(0, 1000)
          : null,
      completed_at: new Date().toISOString(),
    })
    .eq("id", jobId)
    .eq("user_id", user.id);

  if (updateError) {
    return timetableApiError(
      500,
      "database-error",
      "Could not update extraction job.",
    );
  }

  return timetableApiOk({ jobId, status: body.status });
}
