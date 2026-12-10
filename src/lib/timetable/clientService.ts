"use client";
import { runLocalTimetableOCR } from "./ocr";
import type { TimetableService } from "./service";
import type {
  ConfirmedTimetable,
  OCRProcessingState,
  PreparedTimetableImage,
  ScheduleData,
  ServiceResult,
  TimetableDraft,
  TimetableEntry,
  TimetableException,
  TimetableExtractionResult,
  TimetableVersion,
} from "./types";

type ServiceErrorCode = Extract<ServiceResult<never>, { ok: false }>["code"];

const preparedImageCache = new Map<string, PreparedTimetableImage>();

function mapErrorCode(code: unknown, status: number): ServiceErrorCode {
  if (
    code === "pending-integration" ||
    code === "unavailable" ||
    code === "validation" ||
    code === "timeout" ||
    code === "cancelled"
  ) {
    return code;
  }
  if (status === 400 || status === 422) return "validation";
  if (status === 408 || status === 504) return "timeout";
  return "unavailable";
}

async function fetchJson<T>(
  input: string,
  init?: RequestInit,
): Promise<ServiceResult<T>> {
  try {
    const res = await fetch(input, {
      ...init,
      headers: {
        ...(init?.body && !(init.body instanceof FormData)
          ? { "Content-Type": "application/json" }
          : {}),
        ...(init?.headers ?? {}),
      },
    });
    const json = (await res.json().catch(() => null)) as {
      ok?: boolean;
      data?: T;
      code?: string;
      message?: string;
      issues?: ServiceResult<T> extends { issues?: infer I } ? I : never;
    } | null;

    if (!res.ok || !json || json.ok === false) {
      return {
        ok: false,
        code: mapErrorCode(json?.code, res.status),
        message:
          json?.message || `Request failed with status ${res.status}.`,
        ...(Array.isArray(json?.issues) ? { issues: json.issues } : {}),
      };
    }

    return { ok: true, data: json.data as T };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return {
        ok: false,
        code: "cancelled",
        message: "The operation was cancelled.",
      };
    }
    return {
      ok: false,
      code: "unavailable",
      message:
        err instanceof Error
          ? err.message
          : "Network error while contacting SunLetter.",
    };
  }
}

export const clientTimetableService: TimetableService = {
  uploadImage(
    image: PreparedTimetableImage,
    onProgress: (percent: number) => void,
    signal: AbortSignal,
  ): Promise<ServiceResult<{ imageId: string }>> {
    return new Promise((resolve) => {
      if (signal.aborted) {
        resolve({
          ok: false,
          code: "cancelled",
          message: "Upload cancelled.",
        });
        return;
      }

      const form = new FormData();
      form.append(
        "file",
        image.blob,
        image.original.name || "timetable.jpg",
      );

      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/api/timetable/images");
      xhr.responseType = "json";

      const onAbort = () => {
        xhr.abort();
      };
      signal.addEventListener("abort", onAbort, { once: true });

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) {
          onProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)));
        }
      };

      xhr.onload = () => {
        signal.removeEventListener("abort", onAbort);
        const body = xhr.response as {
          ok?: boolean;
          data?: { imageId: string };
          code?: string;
          message?: string;
        } | null;

        if (xhr.status >= 200 && xhr.status < 300 && body?.ok && body.data?.imageId) {
          onProgress(100);
          preparedImageCache.set(body.data.imageId, image);
          resolve({ ok: true, data: { imageId: body.data.imageId } });
          return;
        }

        resolve({
          ok: false,
          code: mapErrorCode(body?.code, xhr.status),
          message: body?.message || "Could not upload timetable image.",
        });
      };

      xhr.onerror = () => {
        signal.removeEventListener("abort", onAbort);
        resolve({
          ok: false,
          code: "unavailable",
          message: "Network error while uploading timetable image.",
        });
      };

      xhr.onabort = () => {
        signal.removeEventListener("abort", onAbort);
        resolve({
          ok: false,
          code: "cancelled",
          message: "Upload cancelled.",
        });
      };

      xhr.send(form);
    });
  },

  async startExtraction(
    imageId: string,
    onState: (state: OCRProcessingState) => void,
    signal: AbortSignal,
  ): Promise<ServiceResult<{ jobId: string }>> {
    onState({
      status: "running",
      stage: "preparing",
      message: "Registering OCR job with your private workspace…",
      jobId: imageId,
    });
    return fetchJson<{ jobId: string }>("/api/timetable/extractions", {
      method: "POST",
      body: JSON.stringify({ imageId }),
      signal,
    });
  },

  async cancelExtraction(jobId: string): Promise<ServiceResult<void>> {
    return fetchJson<void>(`/api/timetable/extractions/${jobId}/cancel`, {
      method: "POST",
      keepalive: true,
    });
  },

  async retrieveExtraction(
    jobId: string,
    onState: (state: OCRProcessingState) => void,
    signal: AbortSignal,
  ): Promise<ServiceResult<TimetableExtractionResult>> {
    let prepared = preparedImageCache.get(jobId);

    if (!prepared) {
      const existing = await fetchJson<{
        job: {
          processing_status: string;
          structured_result: TimetableExtractionResult | null;
          error_details: string | null;
        };
      }>(`/api/timetable/extractions/${jobId}`, { signal });

      if (!existing.ok) return existing;
      if (
        existing.data.job.processing_status === "completed" &&
        existing.data.job.structured_result
      ) {
        return { ok: true, data: existing.data.job.structured_result };
      }

      const imgRes = await fetch(`/api/timetable/images?imageId=${jobId}`, {
        signal,
      }).catch(() => null);
      if (!imgRes || !imgRes.ok) {
        return {
          ok: false,
          code: "unavailable",
          message: "Uploaded timetable image could not be loaded for OCR.",
        };
      }
      const blob = await imgRes.blob();
      prepared = {
        original: new File([blob], "timetable.jpg", { type: blob.type }),
        blob,
        width: 0,
        height: 0,
        rotation: 0,
        crop: { x: 0, y: 0, width: 1, height: 1 },
        mimeType: "image/jpeg",
      };
    }

    try {
      const { extractedText, result } = await runLocalTimetableOCR(
        prepared,
        jobId,
        onState,
        signal,
      );

      await fetch(`/api/timetable/extractions/${jobId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "completed",
          extractedText,
          structuredResult: result,
        }),
        signal,
      }).catch(() => null);

      return { ok: true, data: result };
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return {
          ok: false,
          code: "cancelled",
          message: "OCR processing was cancelled.",
        };
      }
      const msg =
        err instanceof Error ? err.message : "OCR processing failed.";
      const isTimeout = msg.toLowerCase().includes("timed out");
      await fetch(`/api/timetable/extractions/${jobId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: isTimeout ? "timed_out" : "failed",
          errorDetails: msg,
        }),
      }).catch(() => null);

      return {
        ok: false,
        code: isTimeout ? "timeout" : "unavailable",
        message: msg,
      };
    }
  },

  saveDraft(draft: TimetableDraft): Promise<ServiceResult<TimetableVersion>> {
    return fetchJson<TimetableVersion>("/api/timetable/versions", {
      method: "POST",
      body: JSON.stringify({ mode: "draft", draft }),
    });
  },

  confirmTimetable(
    draft: TimetableDraft,
  ): Promise<ServiceResult<ConfirmedTimetable>> {
    return fetchJson<ConfirmedTimetable>("/api/timetable/versions", {
      method: "POST",
      body: JSON.stringify({ mode: "confirm", draft }),
    });
  },

  fetchDailySchedule(date: string): Promise<ServiceResult<ScheduleData>> {
    const q = encodeURIComponent(date);
    return fetchJson<ScheduleData>(`/api/timetable/schedule?mode=daily&date=${q}`);
  },

  fetchWeeklySchedule(weekStart: string): Promise<ServiceResult<ScheduleData>> {
    const q = encodeURIComponent(weekStart);
    return fetchJson<ScheduleData>(
      `/api/timetable/schedule?mode=weekly&weekStart=${q}`,
    );
  },

  fetchClassDetails(id: string): Promise<ServiceResult<TimetableEntry>> {
    return fetchJson<TimetableEntry>(
      `/api/timetable/classes/${encodeURIComponent(id)}`,
    );
  },

  updateClass(
    versionId: string,
    entry: TimetableEntry,
  ): Promise<ServiceResult<TimetableEntry>> {
    return fetchJson<TimetableEntry>(
      `/api/timetable/versions/${encodeURIComponent(versionId)}/classes`,
      {
        method: "PUT",
        body: JSON.stringify({ entry }),
      },
    );
  },

  deleteClass(versionId: string, entryId: string): Promise<ServiceResult<void>> {
    return fetchJson<void>(
      `/api/timetable/versions/${encodeURIComponent(versionId)}/classes?entryId=${encodeURIComponent(entryId)}`,
      {
        method: "DELETE",
      },
    );
  },

  listVersions(): Promise<ServiceResult<TimetableVersion[]>> {
    return fetchJson<TimetableVersion[]>("/api/timetable/versions");
  },

  manageVersion(
    id: string,
    action: "activate" | "archive" | "effective-date",
    effectiveFrom?: string,
  ): Promise<ServiceResult<TimetableVersion>> {
    return fetchJson<TimetableVersion>(
      `/api/timetable/versions/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        body: JSON.stringify({ action, effectiveFrom }),
      },
    );
  },

  manageExceptions(
    versionId: string,
    exceptions: TimetableException[],
  ): Promise<ServiceResult<TimetableException[]>> {
    return fetchJson<TimetableException[]>(
      `/api/timetable/versions/${encodeURIComponent(versionId)}/exceptions`,
      {
        method: "PUT",
        body: JSON.stringify({ exceptions }),
      },
    );
  },
};
