import { extractText } from "unpdf";
import {
  requireTimetableApiUser,
  timetableApiError,
  timetableApiOk,
} from "../../../../lib/timetable/apiAuth";

const MAX_PDF_BYTES = 10 * 1024 * 1024;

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
    return timetableApiError(400, "missing-file", "PDF file is required.");
  }
  if (file.size <= 0 || file.size > MAX_PDF_BYTES) {
    return timetableApiError(
      400,
      "file-too-large",
      "PDF file must be under 10 MB.",
    );
  }

  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const { text } = await extractText(bytes, { mergePages: true });
    const clean = String(text ?? "").trim().slice(0, 6000);
    if (!clean) {
      return timetableApiError(
        400,
        "validation",
        "No readable text was found in this PDF.",
      );
    }
    return timetableApiOk({ text: clean });
  } catch {
    return timetableApiError(
      400,
      "unsupported-file",
      "Could not extract text from this PDF file.",
    );
  }
}
