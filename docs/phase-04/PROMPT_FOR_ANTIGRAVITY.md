# SUNLETTER — PHASE 04 HANDOVER: FRONTEND FINISHING + BACKEND INTEGRATION

Act as the backend and integration owner for the existing SunLetter application in `H:\HRUTHI-APP`. Continue from the existing Codex Phase 04-A implementation. Do not rebuild or redesign the app. Complete remaining frontend verification and implement the real timetable backend. Preserve all user changes. Do not push or deploy without explicit authorization.

## Read and audit first

Read AGENTS.md, README.md, git status/current branch, the installed relevant Next.js guides in `node_modules/next/dist/docs/`, and:

- `docs/phase-04/CODEX_FRONTEND_REPORT.md`
- `docs/phase-04/FRONTEND_BACKEND_CONTRACT.md`
- `docs/phase-04/SCREEN_INVENTORY.md`
- `docs/phase-04/ANTIGRAVITY_HANDOVER.md`
- `docs/PHASE_04_INTEGRATION_CONTRACT.md`
- Existing auth, Supabase migrations, onboarding domain code and dashboard entry routing.

Audit actual files instead of trusting previous completion reports. This checkout has onboarding types/actions/migrations, but the reported `/onboarding` route and UI components are absent. Auth currently routes to `/dashboard`. Reconcile that discrepancy before adding an onboarding gate; do not redirect into a missing route.

## Already implemented by Codex

Frontend routes: `/timetable`, `/timetable/setup`, `/timetable/upload`, `/timetable/prepare`, `/timetable/processing`, `/timetable/review`, `/timetable/manual`, `/timetable/edit`, `/timetable/manage`, `/timetable/confirmation`.

The 12 requested screens are represented: setup, upload, preparation, OCR processing, extracted review, manual creation, confirmation, daily view, weekly view, class details, editing and version management.

Working local behavior includes browser file selection/camera request/drag-drop, preview/replace/remove, type/size/decode validation, canvas rotation/cropping, preview zoom/reset/comparison, subject/time/type/faculty/room/notes/color forms, add/edit/remove, duplication across days, merge/split, overlap validation, holiday/cancellation/replacement draft editing, weekly grid/list switching and accessible dialogs.

Production timetable data and persistence are NOT connected. Every default service method returns integration-pending. No real OCR, private storage, migrations or timetable database writes were implemented. No fake classes, progress timers or successful database responses are shipped. Confirmation requires a persistence acknowledgment.

Preserve the first approved reference: `StudySakhi_Complete_Visual_Assets/UI References/a_clean_pastel_cohesive_mobile_app_ui_mockup_col.png`. Reuse existing tokens and original illustrations. Keep cream/lavender/blush/sage styling, existing typography, botanical accents and mobile-first layouts.

## Remaining frontend work

1. Run the final combined browser suite uninterrupted. Earlier observed runs passed 90 actual-route and 108 populated-fixture overflow checks across all nine requested widths, but the combined suite has not completed successfully in one final run.
2. The test helper formerly changed image loading attributes before hydration, generating hydration warnings. It now scrolls visible images naturally instead; verify this revised helper. Capture console warnings/errors as well as page exceptions.
3. Recheck focus trapping, reverse Tab, Escape, focus restoration and nested destructive dialogs. A focus-wrap correction passed a focused retest; see `focused-browser-results.json`.
4. Recheck selected-image persistence across client navigation without HMR, all crop/rotate/zoom/reset actions, unreadable/oversized files and drag-drop/camera fallback.
5. Check cross-day merge selection isolation, subject identity/color consistency, replacement controls fixed to their date, low-confidence issue clearing after review and save-time validation.
6. Verify details-to-edit navigation opens a sensible editing context, and audit unsaved drafts when navigating away, changing versions or uploading a revised image. Improve only where needed.
7. Wire authenticated academic context and real backend loading/error/empty/success states. Use actual data; keep local edits on rejected writes.
8. Recheck all screens at 320, 360, 390, 393, 430, 768, 1024, 1440 and 1920 px. Capture refreshed mobile/desktop screenshots and compare with the first reference. Check contrast, touch targets, overflow, scrolling and reduced motion.

## Backend implementation

Use `src/lib/timetable/types.ts` and `service.ts` as the centralized contract. Replace the pending adapter with authenticated transport. Do not put database logic in presentation components.

Implement every required operation: uploadImage, startExtraction, cancelExtraction, retrieveExtraction, saveDraft, confirmTimetable, fetchDailySchedule, fetchWeeklySchedule, fetchClassDetails, updateClass, deleteClass, listVersions, manageVersion and manageExceptions.

Design and implement user-scoped schema/migrations for subjects, timetable versions, entries, date exceptions, extraction jobs and image metadata as needed. Add ownership checks, RLS, validation constraints, indexes and safe migration documentation. Reuse existing profiles and student data.

Implement private image storage. Validate actual content, size and ownership server-side. Preserve original/prepared image association; use authenticated or short-lived authorized access. Define cleanup/retention for cancelled and abandoned uploads. Never expose private images through public buckets.

Implement real OCR and extraction: actual stages/progress, indeterminate state where necessary, confidence and validation issues, normalized weekdays/periods/times/session types, actual deadlines, unreadable-image errors, retry and idempotent cancellation. Honor AbortSignal and reconcile jobs created during abort races. Do not fabricate results or progress.

Persist drafts and confirm atomically only after server validation. Return the saved version and authoritative summary only after commit. Exclude breaks/free periods appropriately from academic metrics. Compute next scheduled class using the student's timezone, effective version and date exceptions. Handle stale updates/concurrency and reload persistence.

Implement date-effective daily/weekly reads, version listing/activation/archive/effective-date changes, and date-specific holidays/cancellations/replacements. Validate overlaps, durations, period numbers, academic routine/day overrides and replacement targets. Elapsed scheduled time must never imply attendance.

Return recurring entries plus exceptions according to the documented frontend convention so exceptions are not applied twice. A daily response must include a complete version for editing and related-class navigation. Wire granular service interfaces where needed without rebuilding the UI.

## Files and boundaries

Primary integration files: `src/lib/timetable/service.ts`, `types.ts`, timetable server layout and `TimetableProvider.tsx`. Preserve auth protection in `src/proxy.ts` and `requireUser()`.

Keep `Primitives.tsx`, `ClassEditor.tsx`, `ImageWorkflow.tsx`, `ScheduleViews.tsx`, `TimetableEditor.tsx`, `TimetablePages.tsx` and `src/styles/timetable.css` visually stable. Make focused fixes, not a replacement frontend.

Fixtures live only under `tests/`; never import them into production routes or seed them as real user data. Do not expand into dashboard redesign, study planning, notifications or unrelated modules.

## Verification and delivery

Run lint, strict TypeScript, production build and existing/new meaningful tests. `npm run build -- --webpack` passed locally; default Turbopack hit Windows loopback-worker EACCES. Investigate environment restrictions rather than weakening security or forcing an unsafe runtime strategy.

Use `node tests/timetable-serve.cjs`, then `node tests/timetable-ui.cjs` in a second terminal. `node tests/timetable-final-check.cjs` covers focused dialog/holiday/reduced-motion checks. Run `node --test tests/timetable-logic.test.mjs tests/onboarding-logic.test.mjs`. Stop only servers started for testing; preserve the user's existing dev server. The test launcher restores generated root TypeScript files when stopped.

Verify live backend flows with authorized test accounts: cross-account isolation, private images, real extraction, cancellation/timeout, rejected saves, persistence after reload, version changes and date exceptions. Fixture tests do not certify backend integration.

Update the Phase 04 reports with actual results, API/migration/environment instructions, screenshots, modified files and limitations. Create a clean local Git checkpoint without discarding user changes. Do not push or deploy without explicit permission. Declare the timetable module operational only after real authenticated end-to-end flows and security checks pass.
