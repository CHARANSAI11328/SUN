import { extractText } from "unpdf";
import {
  requireTimetableApiUser,
  timetableApiError,
  timetableApiOk,
} from "../../../../lib/timetable/apiAuth";

const MAX_PDF_BYTES = 10 * 1024 * 1024;
const MAX_PDF_TEXT_CHARS = 8000;

function hasPdfMagicHeader(bytes: Uint8Array): boolean {
  const limit = Math.min(bytes.length, 16);
  let i = 0;

  // Allow optional UTF-8 BOM (EF BB BF)
  if (
    limit >= 3 &&
    bytes[0] === 0xef &&
    bytes[1] === 0xbb &&
    bytes[2] === 0xbf
  ) {
    i = 3;
  }

  // Allow optional leading ASCII whitespace
  while (
    i < limit &&
    (bytes[i] === 0x20 ||
      bytes[i] === 0x09 ||
      bytes[i] === 0x0a ||
      bytes[i] === 0x0d)
  ) {
    i++;
  }

  // Require "%PDF-" (25 50 44 46 2D) within first 16 bytes
  if (i + 5 > limit) return false;
  return (
    bytes[i] === 0x25 &&
    bytes[i + 1] === 0x50 &&
    bytes[i + 2] === 0x44 &&
    bytes[i + 3] === 0x46 &&
    bytes[i + 4] === 0x2d
  );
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
    return timetableApiError(400, "missing-file", "PDF file is required.");
  }
  if (file.size <= 0 || file.size > MAX_PDF_BYTES) {
    return timetableApiError(
      400,
      "file-too-large",
      "PDF file must be between 1 byte and 10 MB.",
    );
  }

  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await file.arrayBuffer());
  } catch {
    return timetableApiError(
      400,
      "invalid-payload",
      "Could not read uploaded PDF bytes.",
    );
  }

  if (!hasPdfMagicHeader(bytes)) {
    return timetableApiError(
      400,
      "unsupported-file",
      "Invalid PDF file. Please upload a real .pdf document.",
    );
  }

  try {
    const { text, totalPages } = await extractText(bytes, { mergePages: true });
    const normalized = String(text ?? "").trim();
    if (!normalized) {
      return timetableApiError(
        400,
        "validation",
        "No readable text was found in this PDF (scanned image PDFs need text).",
      );
    }
    const truncated = normalized.length > MAX_PDF_TEXT_CHARS;
    const clean = normalized.slice(0, MAX_PDF_TEXT_CHARS);
    return timetableApiOk({
      text: clean,
      totalPages: typeof totalPages === "number" ? totalPages : 1,
      truncated,
    });
  } catch {
    return timetableApiError(
      400,
      "unsupported-file",
      "Could not extract text from this PDF file.",
    );
  }
}
