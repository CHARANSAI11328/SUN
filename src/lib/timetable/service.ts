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

/** Implement in an authenticated adapter. Never return optimistic success for writes. */
export interface TimetableService {
  uploadImage(
    image: PreparedTimetableImage,
    onProgress: (percent: number) => void,
    signal: AbortSignal,
  ): Promise<ServiceResult<{ imageId: string }>>;
  startExtraction(
    imageId: string,
    onState: (state: OCRProcessingState) => void,
    signal: AbortSignal,
  ): Promise<ServiceResult<{ jobId: string }>>;
  cancelExtraction(jobId: string): Promise<ServiceResult<void>>;
  retrieveExtraction(
    jobId: string,
    onState: (state: OCRProcessingState) => void,
    signal: AbortSignal,
  ): Promise<ServiceResult<TimetableExtractionResult>>;
  saveDraft(draft: TimetableDraft): Promise<ServiceResult<TimetableVersion>>;
  confirmTimetable(
    draft: TimetableDraft,
  ): Promise<ServiceResult<ConfirmedTimetable>>;
  fetchDailySchedule(date: string): Promise<ServiceResult<ScheduleData>>;
  fetchWeeklySchedule(weekStart: string): Promise<ServiceResult<ScheduleData>>;
  fetchClassDetails(id: string): Promise<ServiceResult<TimetableEntry>>;
  updateClass(
    versionId: string,
    entry: TimetableEntry,
  ): Promise<ServiceResult<TimetableEntry>>;
  deleteClass(versionId: string, entryId: string): Promise<ServiceResult<void>>;
  listVersions(): Promise<ServiceResult<TimetableVersion[]>>;
  manageVersion(
    id: string,
    action: "activate" | "archive" | "effective-date",
    effectiveFrom?: string,
  ): Promise<ServiceResult<TimetableVersion>>;
  manageExceptions(
    versionId: string,
    exceptions: TimetableException[],
  ): Promise<ServiceResult<TimetableException[]>>;
}
const pending = async (): Promise<ServiceResult<never>> => ({
  ok: false,
  code: "pending-integration",
  message:
    "Timetable services are not connected yet. Your changes have not been saved.",
});
/** The only production adapter in Phase 04-A. Deliberately makes no network requests. */
export const timetableService: TimetableService = {
  uploadImage: pending,
  startExtraction: pending,
  cancelExtraction: pending,
  retrieveExtraction: pending,
  saveDraft: pending,
  confirmTimetable: pending,
  fetchDailySchedule: pending,
  fetchWeeklySchedule: pending,
  fetchClassDetails: pending,
  updateClass: pending,
  deleteClass: pending,
  listVersions: pending,
  manageVersion: pending,
  manageExceptions: pending,
};
