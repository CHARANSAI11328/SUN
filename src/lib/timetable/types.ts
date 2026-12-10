import type { Weekday } from "../onboarding/types";
export type { Weekday };
export type SessionType =
  | "lecture"
  | "laboratory"
  | "tutorial"
  | "seminar"
  | "break"
  | "free"
  | "other";
export type SubjectColor = "lavender" | "sage" | "blush" | "sunshine";
export interface Subject {
  id: string;
  name: string;
  code?: string;
  color: SubjectColor;
}
export interface TimetableEntry {
  id: string;
  weekday: Weekday;
  period: number | null;
  subject: Subject;
  faculty: string;
  room: string;
  startTime: string;
  endTime: string;
  sessionType: SessionType;
  notes?: string;
  confidence?: number;
  status?: "scheduled" | "cancelled" | "replacement";
}
export interface TimetableException {
  id: string;
  date: string;
  kind: "holiday" | "cancellation" | "replacement";
  entryId?: string;
  replacement?: TimetableEntry;
  note: string;
}
export interface TimetableDraft {
  id?: string;
  name: string;
  effectiveFrom: string;
  entries: TimetableEntry[];
  exceptions: TimetableException[];
  source: "manual" | "image";
}
export interface TimetableVersion extends TimetableDraft {
  id: string;
  status: "active" | "draft" | "archived";
  updatedAt: string;
}
export interface ValidationIssue {
  entryId?: string;
  field?: keyof TimetableEntry;
  severity: "error" | "warning";
  message: string;
}
export interface PreparedTimetableImage {
  original: File;
  blob: Blob;
  width: number;
  height: number;
  rotation: 0 | 90 | 180 | 270;
  /** Fractional crop of the rotated image, before output scaling. */
  crop: { x: number; y: number; width: number; height: number };
  mimeType: "image/jpeg";
}
export type OCRStage =
  "preparing" | "reading" | "identifying" | "organizing" | "review";
export interface OCRProcessingState {
  status:
    | "idle"
    | "pending-integration"
    | "running"
    | "failed"
    | "timed-out"
    | "cancelled"
    | "completed";
  stage?: OCRStage;
  progress?: number;
  message?: string;
  jobId?: string;
}
export interface TimetableExtractionResult {
  jobId: string;
  draft: TimetableDraft;
  issues: ValidationIssue[];
}
export interface TimetableSummary {
  totalSubjects: number;
  weeklyClasses: number;
  workingDays: number;
  academicHours: number;
  nextClass: TimetableEntry | null;
}
export interface ConfirmedTimetable {
  version: TimetableVersion;
  summary: TimetableSummary;
}
export interface AcademicContext {
  semester?: string;
  institution?: string;
  timezone?: string;
  workingDays?: Weekday[];
  collegeStartTime?: string;
  collegeEndTime?: string;
  dayOverrides?: Partial<
    Record<Weekday, { collegeStartTime: string; collegeEndTime: string }>
  >;
  error?: string;
}
export interface ScheduleData {
  entries: TimetableEntry[];
  exceptions: TimetableException[];
  version: TimetableVersion | null;
}
export type Resource<T> =
  | { status: "loading" }
  | { status: "pending-integration" }
  | { status: "error"; message: string }
  | { status: "ready"; data: T };
export type ServiceResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      code:
        | "pending-integration"
        | "unavailable"
        | "validation"
        | "timeout"
        | "cancelled";
      message: string;
      issues?: ValidationIssue[];
    };
