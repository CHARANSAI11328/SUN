# Antigravity Phase 04-B Implementation Plan

## 1. Handover Audit Summary

- **Frontend State (`8f0ae46`)**: Codex delivered all 12 timetable screens across `/timetable`, `/timetable/setup`, `/timetable/upload`, `/timetable/prepare`, `/timetable/processing`, `/timetable/review`, `/timetable/manual`, `/timetable/edit`, `/timetable/manage`, and `/timetable/confirmation`.
- **Service Boundary**: `src/lib/timetable/service.ts` exports `timetableService` returning `pending-integration` for all 14 contract methods. `TimetableProvider` accepts an injected `service` and `InitialTimetableData`.
- **Auth & Routing Reconciled**: As noted in `ANTIGRAVITY_HANDOVER.md`, `/onboarding` was removed in `e017328` and auth routes directly to `/dashboard`. Phase 04-B preserves `/dashboard` and `/timetable/*` under `requireUser()` + `src/proxy.ts` without redirecting to a missing `/onboarding` route.
- **Build Environment Note**: Webpack production build (`npm run build -- --webpack`) is used per handover due to Windows loopback `EACCES` on Turbopack PostCSS workers.

## 2. Database & Private Storage (`supabase/migrations/202612100002_phase04_timetable.sql`)

- Tables: `timetable_versions`, `subjects`, `timetable_entries`, `timetable_extraction_jobs`, `timetable_exceptions`.
- Security: `anon` revoked; RLS enabled on every table scoped to `(select auth.uid()) = user_id`; cross-user FK ownership checks; atomic `activate_timetable_version(p_version_id, p_effective_from)` RPC preventing overlapping active versions.
- Storage: Private `timetables` bucket (`public = false`, 10 MiB limit, `image/jpeg|image/png|image/webp`), user-folder RLS.

## 3. OCR & Structured Timetable Extraction

- **Engine**: Lazy-loaded local `tesseract.js` Web Worker running in the browser on the prepared JPEG (zero external AI APIs, zero third-party image transmission).
- **Preprocessing**: Offscreen canvas luminance normalization + contrast boost prior to recognition.
- **Parser (`src/lib/timetable/parser.ts`)**: Bounding-box + text parser supporting horizontal/vertical weekday layouts, time ranges, period numbers, labs, breaks, faculty/rooms, confidence scoring, and strict null/warning flagging for missing fields.

## 4. Backend APIs & Service Connection

- Server repository (`src/lib/timetable/serverRepository.ts`) + validation (`src/lib/timetable/validation.ts`) + Phase 05 query helpers (`src/lib/timetable/dashboardQueries.ts`).
- Authenticated Route Handlers under `src/app/api/timetable/` (`images`, `extractions`, `versions`, `schedule`, `classes`).
- Connect `timetableService` in `src/lib/timetable/service.ts` to the authenticated client adapter.
- Verify with Node unit tests, Playwright E2E + responsive checks, live Supabase RLS isolation checks, and Webpack production build.
