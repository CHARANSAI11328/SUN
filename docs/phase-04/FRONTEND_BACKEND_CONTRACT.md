# Phase 04-A frontend / backend contract

Contract version: 1. Source of truth: `src/lib/timetable/types.ts` and `service.ts`.

## Ownership and connection point

Codex owns the presentation in `src/components/timetable` and `src/styles/timetable.css`. Antigravity should replace the explicit pending adapter exported as `timetableService` in `src/lib/timetable/service.ts` with authenticated service calls. Do not add database access to presentation components. `TimetableProvider` accepts a service instance and optional `InitialTimetableData` for real server-loaded draft/extraction/confirmation state. Server layout props must be serializable; inject a client adapter at the client boundary, not as function props from a server component.

The production adapter currently returns `{ ok: false, code: "pending-integration", message }` for every operation. It does not make requests or return fabricated records. Successful persistence UI is reachable only through a successful service response or genuine confirmed initial data. The test application is the sole consumer of test initial data.

## Existing authenticated reads

`src/app/timetable/layout.tsx` uses `requireUser()` and reads `student_profiles.semester,institution_name,timezone` and `daily_routines.working_days,college_start_time,college_end_time,day_specific_overrides` for the authenticated user. Existing Supabase auth and RLS remain authoritative. Failed academic reads produce a notice, not invented personal values. Timetable routes also participate in the existing session-refresh proxy.

The current checkout has onboarding types, actions, migrations and reports but **no `/onboarding` route or onboarding components**. The current auth completion route goes to `/dashboard`. Phase 04-A deliberately does not restore onboarding or change that routing. Antigravity must reconcile the Phase 03 completion gate before requiring it; redirecting to a missing route would break navigation.

## Domain types

| Type | Contract |
| --- | --- |
| `Weekday` | Reuses onboarding's numeric 1–7, Monday–Sunday |
| `Subject` | Stable ID, name, optional code, semantic color: lavender/sage/blush/sunshine |
| `TimetableEntry` | Stable ID, weekday, nullable period, subject, faculty, room, HH:mm start/end, session type, optional notes/confidence/status |
| `SessionType` | lecture, laboratory, tutorial, seminar, break, free, other |
| `TimetableDraft` | Optional persisted ID, name, effectiveFrom (YYYY-MM-DD), entries, exceptions, manual/image source |
| `TimetableVersion` | Draft plus required ID, active/draft/archived status and ISO updatedAt |
| `TimetableException` | ID, date, holiday/cancellation/replacement, optional target entry/replacement, note |
| `ValidationIssue` | Optional entry ID and field, error/warning severity, actionable message |
| `TimetableExtractionResult` | Job ID, editable draft and issues; no synthetic entries allowed |
| `OCRProcessingState` | idle/pending-integration/running/failed/timed-out/cancelled/completed; optional stage, actual percent, message, job ID |
| `TimetableSummary` | Backend-supplied subjects, weekly classes, working days, academic hours, next class or null |
| `ConfirmedTimetable` | Persisted version and authoritative summary |
| `Resource<T>` | loading/pending-integration/error/ready discriminated union |
| `ServiceResult<T>` | ok + data, or error code/message/optional validation issues |

Academic timetable entries are same-day sessions. Overnight sessions are explicitly rejected by local validation. Times are HH:mm in the student's academic timezone, not UTC timestamps. Dates are ISO calendar dates. Confidence is a fraction 0–1; values below 0.8 are highlighted. Backend must normalize and validate all fields, including IDs, enum values, finite times and dates.

## Image output

`PreparedTimetableImage` contains the original browser `File`, JPEG `Blob`, output pixel dimensions, clockwise rotation (0/90/180/270), and fractional crop `{x,y,width,height}` in the **rotated original's coordinate space**. White-backed JPEG quality is 0.94; longest output side is capped at 3200 pixels without upscaling. Preview zoom does not alter output. The client accepts JPEG/PNG/WebP up to 10 MiB, rejects empty/unreadable images, and caps decoded source dimensions at 40 MP. HEIC/PDF conversion and complex preprocessing are outside Phase 04-A.

File/blob objects are tab-local and must be uploaded using the service adapter, not serialized into JSON or database records. Object URLs are revoked on replacement/unmount. Backend must revalidate actual content and size independently; browser validation is UX only. No storage bucket, public image URL or persistence architecture was introduced.

## Required service methods

| Method | Input → successful output |
| --- | --- |
| `uploadImage` | prepared image, actual upload progress callback, AbortSignal → imageId |
| `startExtraction` | imageId, state callback, signal → jobId |
| `cancelExtraction` | jobId → void acknowledgment |
| `retrieveExtraction` | jobId, state callback, signal → extraction result |
| `saveDraft` | complete draft → persisted draft version |
| `confirmTimetable` | complete draft including exceptions → persisted version + summary |
| `fetchDailySchedule` | ISO date → entries, date exceptions, active version or null |
| `fetchWeeklySchedule` | ISO Monday date → entries, week exceptions, active version or null |
| `fetchClassDetails` | entry ID → entry including optional notes |
| `updateClass` | version ID + entry → persisted entry |
| `deleteClass` | version ID + entry ID → void acknowledgment |
| `listVersions` | no arguments → actual saved versions, including drafts and archived records |
| `manageVersion` | version ID, activate/archive/effective-date, optional date → persisted version |
| `manageExceptions` | version ID + exceptions → persisted exceptions |

`fetchDailySchedule` and `fetchWeeklySchedule` return the recurring entries plus exceptions; frontend applies date exceptions once. `version.entries` must include the complete version for editing and related-class navigation, even when the top-level daily entries are scoped to one weekday. Weekly input is the Monday containing the selected date. Return `ready` with `version:null` for an actual empty account; return pending/unavailable on missing integration/connection failure, never a false empty account.

The full draft editor intentionally saves classes and exceptions together through `saveDraft` / `confirmTimetable`. The granular `updateClass`, `manageExceptions` and `fetchClassDetails` interfaces are extension points for backend integrations that need independently loaded details or granular persistence. Current details render the real supplied schedule entry and deletion calls `deleteClass`; edit opens the complete draft. If schedule data omits notes or other details, fetch/enrich them in the adapter before supplying the entry.

## OCR lifecycle

Processing calls upload → start → retrieve. Retrieve must complete with results or a typed failure, and must publish real state changes. It can own polling, streaming or subscription logic. Publish the job ID as soon as allocated so cancellation can reach it. Honor AbortSignal in every request, dispose subscriptions, enforce an actual request/job deadline and return `code:"timeout"` (or publish `timed-out`). No fake timers or synthetic progress exist in the UI. Omit progress for indeterminate states; supply 0–100 for determinate states. UI clamps the rendered percentage.

Cancel aborts the local request and requests server cancellation if a job ID is known. Unmount also attempts cancellation. A cancellation rejection is surfaced; it is not displayed as acknowledged server success. The adapter must reconcile jobs allocated during an abort race and make cancellation idempotent. Retry starts a new extraction attempt. Successful results populate the provider draft and navigate to review; no timetable persistence occurs at extraction time.

## Component callbacks and state

| Component | Inputs / callbacks |
| --- | --- |
| `WeekdaySelector`, `Segmented` | controlled value and onChange |
| `ClassEditor` | entry, subjects, onSave(entry, duplicateDays), onClose |
| `SessionListEditor` | entries, selected day, external issues, onChange(entries) |
| `ExceptionEditor` | entries, exceptions, onChange(exceptions) |
| `OCRProgress` | externally supplied state, onCancel, onRetry |
| `UploadProgress` | optional externally supplied percentage |
| `DailyTimetable` | ScheduleData, selected date, actual clock, academic context, onSelect |
| `WeeklyTimetable` | ScheduleData, week start, onSelect |
| `ClassDetailsSheet` | entry, related entries, onEdit, async onDelete, onRelated, onClose, busy/error |
| `TimetableSummary` | authoritative summary |
| `TimetableVersionCard` | version, onAction(action,date), onOpen |
| `StatePanel`, `Notice` | explicit content and loading/empty/error/pending variant |

## Persistence and validation responsibilities

Local edits are in React memory, retained while moving inside the timetable layout. Refreshing/leaving can discard them. There is no localStorage persistence or claimed database success. A beforeunload warning protects dirty drafts on browser unload; an explicit confirmation protects replacing them from management. Local validation checks required subjects/times, positive periods, same-day duration and overlaps. Missing periods/low confidence remain warnings. The backend owns final conflicts, effective-date/version rules, concurrency control, owner checks, cancellation/replacement consistency and atomic persistence.

Do not trust frontend IDs or success conditions for authorization. All writes and reads must be authenticated, user-scoped and validated server-side. Return sanitized, actionable error messages. Backend confirmation must include the entire saved draft and its exceptions. Do not mark confirmation successful before the transaction commits.
