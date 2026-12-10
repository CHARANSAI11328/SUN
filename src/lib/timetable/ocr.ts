"use client";
import { parseTimetableFromOCR, type OCRLineInput } from "./parser";
import type {
  OCRProcessingState,
  PreparedTimetableImage,
  TimetableExtractionResult,
} from "./types";

const OCR_TIMEOUT_MS = 60_000;

async function preprocessBlobForOCR(blob: Blob): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(blob);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas context unavailable.");
    ctx.drawImage(bitmap, 0, 0);

    // Grayscale + contrast boost to improve timetable grid/text legibility
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = imgData.data;
    const factor = 1.35;
    for (let i = 0; i < d.length; i += 4) {
      const gray = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      const boosted = Math.max(
        0,
        Math.min(255, Math.round((gray - 128) * factor + 128)),
      );
      d[i] = boosted;
      d[i + 1] = boosted;
      d[i + 2] = boosted;
    }
    ctx.putImageData(imgData, 0, 0);
    return canvas;
  } finally {
    bitmap.close();
  }
}

export async function runLocalTimetableOCR(
  prepared: PreparedTimetableImage,
  jobId: string,
  onState: (state: OCRProcessingState) => void,
  signal: AbortSignal,
): Promise<{ extractedText: string; result: TimetableExtractionResult }> {
  if (signal.aborted) {
    throw new DOMException("OCR cancelled", "AbortError");
  }

  onState({
    status: "running",
    stage: "preparing",
    jobId,
    message: "Enhancing timetable contrast for reading…",
  });

  const canvas = await preprocessBlobForOCR(prepared.blob);
  if (signal.aborted) {
    throw new DOMException("OCR cancelled", "AbortError");
  }

  onState({
    status: "running",
    stage: "reading",
    progress: 0,
    jobId,
    message: "Loading local OCR worker…",
  });

  const { createWorker } = await import("tesseract.js");
  let worker: Awaited<ReturnType<typeof createWorker>> | null = null;
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    if (worker) {
      void worker.terminate().catch(() => {});
    }
  }, OCR_TIMEOUT_MS);

  const onAbort = () => {
    if (worker) {
      void worker.terminate().catch(() => {});
    }
  };
  signal.addEventListener("abort", onAbort, { once: true });

  try {
    worker = await createWorker("eng", 1, {
      logger: (msg) => {
        if (signal.aborted || timedOut) return;
        if (
          msg.status === "recognizing text" &&
          typeof msg.progress === "number"
        ) {
          onState({
            status: "running",
            stage: "reading",
            progress: Math.round(msg.progress * 100),
            jobId,
            message: "Reading timetable text locally…",
          });
        }
      },
    });

    if (signal.aborted) {
      throw new DOMException("OCR cancelled", "AbortError");
    }

    const recognized = await worker.recognize(canvas);

    if (timedOut) {
      throw new Error("TIMED_OUT");
    }
    if (signal.aborted) {
      throw new DOMException("OCR cancelled", "AbortError");
    }

    onState({
      status: "running",
      stage: "identifying",
      jobId,
      message: "Identifying weekdays, periods, and timings…",
    });

    const rawLines = ((recognized.data as unknown as {
      lines?: Array<{
        text?: string;
        confidence?: number;
        bbox?: { x0: number; y0: number; x1: number; y1: number };
        words?: Array<{
          text?: string;
          confidence?: number;
          bbox?: { x0: number; y0: number; x1: number; y1: number };
        }>;
      }>;
    }).lines ?? []) as Array<{
      text?: string;
      confidence?: number;
      bbox?: { x0: number; y0: number; x1: number; y1: number };
      words?: Array<{
        text?: string;
        confidence?: number;
        bbox?: { x0: number; y0: number; x1: number; y1: number };
      }>;
    }>;

    const lines: OCRLineInput[] = rawLines.map((l) => ({
      text: l.text ?? "",
      confidence: typeof l.confidence === "number" ? l.confidence / 100 : 0.7,
      bbox: l.bbox,
      words: (l.words ?? [])
        .filter((w) => w.text && w.bbox)
        .map((w) => ({
          text: w.text!,
          confidence:
            typeof w.confidence === "number" ? w.confidence / 100 : 0.7,
          bbox: w.bbox!,
        })),
    }));

    onState({
      status: "running",
      stage: "organizing",
      jobId,
      message: "Organizing extracted classes for your review…",
    });

    const extractedText = String(recognized.data.text ?? "").slice(0, 20000);
    const parsed = parseTimetableFromOCR(lines, extractedText);

    onState({
      status: "running",
      stage: "review",
      jobId,
      message: "Opening timetable review…",
    });

    return {
      extractedText,
      result: {
        jobId,
        draft: parsed.draft,
        issues: parsed.issues,
      },
    };
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", onAbort);
    if (worker) {
      await worker.terminate().catch(() => {});
    }
  }
}
