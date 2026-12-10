# SunLetter Phase 04-B — Backend Architecture

## Overview

Phase 04-B connects Codex's Phase 04-A timetable frontend (`/timetable/*`) to an authenticated, user-scoped Next.js Route Handler + Supabase PostgreSQL + Supabase Storage backend, paired with a zero-cost local `tesseract.js` Web Worker OCR pipeline.

## Layer Separation

1. **Client Service Adapter (`src/lib/timetable/clientService.ts`)**
   - Implements all 14 methods of `TimetableService` (`src/lib/timetable/service.ts`).
   - Uses `XMLHttpRequest` for `uploadImage` to report genuine upload progress (`0–100%`) and support `AbortSignal` cancellation.
   - Uses `fetch` with `keepalive: true` for `cancelExtraction`.
   - Coordinates local Web Worker OCR (`src/lib/timetable/ocr.ts`) with server-side extraction job state (`/api/timetable/extractions/**`).
2. **Route Handlers (`src/app/api/timetable/**`)**
   - All routes authenticate via `requireTimetableApiUser()` (`src/lib/timetable/apiAuth.ts`), which verifies `authClient(false).auth.getUser()` and `user.email_confirmed_at`.
   - Every response sets `Cache-Control: private, no-store, max-age=0`.
   - Client-supplied `user_id` values are never accepted or trusted; ownership is enforced from `user.id` + Supabase RLS.
3. **Server Repository (`src/lib/timetable/serverRepository.ts`)**
   - Encapsulates all Supabase PostgreSQL reads/writes: `saveDraftOrConfirm`, `getActiveVersion`, `getDailySchedule`, `getWeeklySchedule`, `getClassDetails`, `listUserVersions`, `manageUserVersion`, `hydrateVersion`, and `computeTimetableSummary`.
   - `getDailySchedule` and `getWeeklySchedule` return recurring entries alongside `exceptions` (without pre-applying `scheduleForDate`) so the frontend does not apply exceptions twice.
4. **Validation & Sanitization (`src/lib/timetable/validation.ts`)**
   - Enforces file size (`<= 10 MiB`), magic-byte image validation (`detectTimetableImageExt` for JPEG/PNG/WEBP), `HH:MM` time normalization, same-day time ranges, overlap detection, exception date/target validation, and deterministic pastel subject colors (`lavender`, `sage`, `blush`, `sunshine`).
5. **Phase 05 Dashboard & Notification Contract (`src/lib/timetable/dashboardQueries.ts`)**
   - Exposes `getMorningTimetableSummary()` for Phase 05 dashboard and reminder modules without implementing notifications or a fake dashboard in Phase 04.
