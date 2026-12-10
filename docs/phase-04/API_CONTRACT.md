# SunLetter Phase 04-B — API Contract

All endpoints require a confirmed authenticated session (`user && user.email_confirmed_at`) and return `Cache-Control: private, no-store, max-age=0`. Unauthenticated requests return `401`.

| Method & Path | Purpose | Request | Response (`{ ok: true, data }` or `{ ok: false, code, message }`) |
| --- | --- | --- | --- |
| `POST /api/timetable/images` | Upload private prepared timetable image | `multipart/form-data` (`file`) | `201 { imageId }` |
| `GET /api/timetable/images?imageId=...` | Stream own private timetable image | Query `imageId` (UUID) | Binary image (`image/jpeg\|png\|webp`) |
| `DELETE /api/timetable/images?imageId=...` | Delete own uploaded image & job | Query `imageId` (UUID) | `{ deleted: true }` |
| `POST /api/timetable/extractions` | Start OCR job (`running`) | `{ imageId }` | `{ jobId }` |
| `GET /api/timetable/extractions/[jobId]` | Retrieve extraction job status/result | Path `jobId` | `{ job }` |
| `PATCH /api/timetable/extractions/[jobId]` | Persist `completed`/`failed`/`timed_out` | `{ status, extractedText?, structuredResult?, errorDetails? }` | `{ jobId, status }` |
| `POST /api/timetable/extractions/[jobId]/cancel` | Idempotent job cancellation | Path `jobId` | `{ jobId, status: "cancelled" }` |
| `GET /api/timetable/versions` | List user's timetable versions | — | `TimetableVersion[]` |
| `POST /api/timetable/versions` | Save draft or atomically confirm/activate | `{ mode: "draft" \| "confirm", draft }` | `TimetableVersion` (draft) or `ConfirmedTimetable` (confirm) |
| `PATCH /api/timetable/versions/[versionId]` | `activate`, `archive`, or update `effective-date` | `{ action, effectiveFrom? }` | `TimetableVersion` |
| `DELETE /api/timetable/versions/[versionId]` | Delete own `draft` version | Path `versionId` | `{ deleted: true }` |
| `PUT /api/timetable/versions/[versionId]/classes` | Upsert single class in own version | `{ entry }` | `TimetableEntry` |
| `DELETE /api/timetable/versions/[versionId]/classes?entryId=...` | Delete single class in own version | Query `entryId` | `{ deleted: true }` |
| `PUT /api/timetable/versions/[versionId]/exceptions` | Replace date-specific exceptions | `{ exceptions }` | `TimetableException[]` |
| `GET /api/timetable/schedule?mode=daily&date=...` | Fetch active daily schedule + exceptions | `mode=daily&date=YYYY-MM-DD` | `ScheduleData` |
| `GET /api/timetable/schedule?mode=weekly&weekStart=...` | Fetch active weekly schedule + exceptions | `mode=weekly&weekStart=YYYY-MM-DD` | `ScheduleData` |
| `GET /api/timetable/classes/[entryId]` | Fetch single class details | Path `entryId` | `TimetableEntry` |
