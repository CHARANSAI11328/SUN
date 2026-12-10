import { NextResponse } from "next/server";
import {
  TIMETABLE_NO_STORE_HEADERS,
  isValidUuid,
  requireTimetableApiUser,
  timetableApiError,
  timetableApiOk,
} from "../../../../lib/timetable/apiAuth";
import {
  TIMETABLE_IMAGE_MAX_BYTES,
  detectTimetableImageExt,
} from "../../../../lib/timetable/validation";

export async function GET(request: Request) {
  const auth = await requireTimetableApiUser();
  if (!auth) {
    return timetableApiError(401, "unauthorized", "Authentication required.");
  }

  const { searchParams } = new URL(request.url);
  const imageId = searchParams.get("imageId");
  const { client, user } = auth;

  if (!isValidUuid(imageId)) {
    return timetableApiError(400, "invalid-image-id", "Valid imageId is required.");
  }

  const { data: job, error: jobError } = await client
    .from("timetable_extraction_jobs")
    .select("image_path")
    .eq("id", imageId)
    .eq("user_id", user.id)
    .maybeSingle();

  const imagePath = job?.image_path;
  if (jobError || !imagePath || !imagePath.startsWith(`${user.id}/`)) {
    return timetableApiError(404, "not-found", "Timetable image not found.");
  }

  const { data: blob, error: downloadError } = await client.storage
    .from("timetables")
    .download(imagePath);

  if (downloadError || !blob) {
    return timetableApiError(404, "not-found", "Timetable image unavailable.");
  }

  const buffer = await blob.arrayBuffer();
  const contentType = imagePath.endsWith(".png")
    ? "image/png"
    : imagePath.endsWith(".webp")
      ? "image/webp"
      : "image/jpeg";

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      ...TIMETABLE_NO_STORE_HEADERS,
      "Content-Type": contentType,
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function POST(request: Request) {
  const auth = await requireTimetableApiUser();
  if (!auth) {
    return timetableApiError(401, "unauthorized", "Authentication required.");
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return timetableApiError(
      400,
      "invalid-payload",
      "Expected multipart/form-data upload.",
    );
  }

  const file = formData.get("file");
  if (!(file instanceof Blob)) {
    return timetableApiError(400, "missing-file", "Timetable image file is required.");
  }

  if (file.size <= 0 || file.size > TIMETABLE_IMAGE_MAX_BYTES) {
    return timetableApiError(
      400,
      "file-too-large",
      "Timetable image must be between 1 byte and 10 MB.",
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const detected = detectTimetableImageExt(bytes);
  if (!detected) {
    return timetableApiError(
      400,
      "unsupported-file",
      "Only valid JPEG, PNG, and WEBP images are supported.",
    );
  }

  const { client, user } = auth;
  const imageId = crypto.randomUUID();
  const storagePath = `${user.id}/${imageId}.${detected.ext}`;

  const { error: uploadError } = await client.storage
    .from("timetables")
    .upload(storagePath, bytes, {
      contentType: detected.mime,
      upsert: false,
    });

  if (uploadError) {
    return timetableApiError(
      500,
      "storage-error",
      "Could not upload timetable image to private storage.",
    );
  }

  const { error: jobError } = await client
    .from("timetable_extraction_jobs")
    .insert({
      id: imageId,
      user_id: user.id,
      image_path: storagePath,
      processing_status: "uploaded",
      ocr_provider: "tesseract.js",
    });

  if (jobError) {
    await client.storage.from("timetables").remove([storagePath]);
    return timetableApiError(
      500,
      "database-error",
      "Could not register timetable image upload.",
    );
  }

  return timetableApiOk({ imageId }, 201);
}

export async function DELETE(request: Request) {
  const auth = await requireTimetableApiUser();
  if (!auth) {
    return timetableApiError(401, "unauthorized", "Authentication required.");
  }

  const { searchParams } = new URL(request.url);
  const imageId = searchParams.get("imageId");
  if (!isValidUuid(imageId)) {
    return timetableApiError(400, "invalid-image-id", "Valid imageId is required.");
  }

  const { client, user } = auth;
  const { data: job } = await client
    .from("timetable_extraction_jobs")
    .select("id, image_path")
    .eq("id", imageId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!job) {
    return timetableApiError(404, "not-found", "Timetable image not found.");
  }

  if (job.image_path && job.image_path.startsWith(`${user.id}/`)) {
    await client.storage.from("timetables").remove([job.image_path]);
  }

  await client
    .from("timetable_extraction_jobs")
    .delete()
    .eq("id", imageId)
    .eq("user_id", user.id);

  return timetableApiOk({ deleted: true });
}
