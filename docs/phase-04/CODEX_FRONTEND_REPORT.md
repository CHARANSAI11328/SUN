# SunLetter Phase 04-A frontend report

Date: 10 December 2026. Scope: timetable frontend only.

## Repository audit

Started on `main` with a clean working tree. Read AGENTS.md, README, Phase 01/02 reports, Phase 03 handover/report, Phase 04 integration contract, auth/server/proxy contracts, onboarding types, dashboard entry point, tokens, existing components and original assets. Read the installed Next.js 16.5.1 guides for layouts/pages and server/client boundaries before implementation. Applied the React best-practices component review; the landing-page design skill was inspected but not applied because this is multi-step product UI.

The first approved reference follows the explicit Phase 01 interpretation: `StudySakhi_Complete_Visual_Assets/UI References/a_clean_pastel_cohesive_mobile_app_ui_mockup_col.png`. Both collages were visually inspected; the first controls the timetable direction.

Actual Phase 03 state differs from its report: onboarding domain code and migrations exist, but the `/onboarding` route and UI components are absent. Auth currently redirects to the existing dashboard. No onboarding reconstruction, dashboard feature work or auth redirect change was included. The timetable layout follows the existing verified-user auth contract and reads academic data through the existing server client.

## Delivered frontend

All 12 requested screens have routes or reusable state-driven views. See `SCREEN_INVENTORY.md` for the route mapping. The implementation includes local file selection, real image decoding/preview/rotation/cropping, an explicit prepared-image output, externally driven OCR stages, editable review/manual schedules, duplication/merge/split, daily and dynamic weekly layouts, class details and destructive confirmations, date exceptions and version management.

Shared types and service interfaces are centralized in `src/lib/timetable`. The default adapter explicitly returns integration-pending for every method. The frontend does not perform database writes, OCR or storage uploads, and does not fabricate classes/progress/success. Confirmation is guarded by a successful persistence result. All test records live in `tests/timetable-fixtures.tsx`, imported solely by a separate test application.

## Architecture and visual system

- `TimetableProvider`: tab-local draft/image/extraction/confirmation state, injected service, authenticated academic context and optional real initial data.
- `Primitives`: shared shell, heading, original art, notices/states, weekday/segmented controls and native accessible dialogs.
- `ClassEditor`: fields, subject selection, time/period inputs, duplication, review cards and session operations.
- `ImageWorkflow`: browser file workflow, canvas preparation, object URL lifecycle and service-driven OCR container.
- `ScheduleViews`: timeline, daily view, weekly grid/list, details sheet and schedule container.
- `TimetableEditor`: manual/review/edit orchestration and date exception editor.
- `TimetablePages`: setup, backend-confirmed summary and version management.
- Thin App Router pages and a verified-user server layout; timetable proxy matcher added.

All palette values reuse existing CSS tokens. Original WebP assets used: `timetable-upload`, `timetable-confirmed`, `botanical`, `books-potted-plant`, `worried-cloud`. No new illustration was generated. Existing Georgia/Arial typography is preserved. CSS is scoped to timetable classes; existing authentication/dashboard presentation was not restyled.

## Verification

- Final ESLint passed. Strict TypeScript passed, including the final production build TypeScript stage.
- `npm run build -- --webpack` passed. Standard Turbopack build was attempted but its PostCSS workers were blocked by loopback TCP `EACCES` in this Windows environment. Webpack production output included all timetable routes. No experimental runtime workaround was forced.
- `node --test tests/timetable-logic.test.mjs tests/onboarding-logic.test.mjs`: 11 tests passed (5 timetable + 6 existing onboarding).
- Actual route browser checks passed at 320, 360, 390, 393, 430, 768, 1024, 1440 and 1920 px: 90 checks, no page-level horizontal overflow.
- Unauthenticated timetable routes redirected to login. Authenticated route testing used an isolated test authentication server; no live account/backend was used.
- Local add/edit/duplicate/split/merge, invalid-time validation, holiday editing, cancel/keep dialog behavior and rejected draft/confirmation saves passed.
- Real image selection, decode, rotate, crop and zoom passed. The production pending adapter showed no artificial progress and no OCR results.
- Populated component/state verification passed 108 additional overflow checks across all nine widths. The aggregate browser run was interrupted by harness readiness issues and a dialog focus assertion; focused retesting is recorded in `focused-browser-results.json`.

Screenshot directory: `docs/phase-04/screenshots/`. `route-*` captures actual protected routes using test auth and the production pending adapter. `fixture-*` captures supplied states from the isolated component test app, including populated review/daily/weekly/details/confirmation/version screens. `manual-local-edits`, `upload-selected`, `preparation` and `processing-pending` capture genuine browser interactions. Mobile and desktop reference comparison uses 390 px and 1440 px screenshots; all nine widths are tested programmatically. Dev tooling is hidden in final screenshot captures.

## Running verification

1. `node tests/timetable-serve.cjs` starts actual routes at localhost:3005, isolated fixtures at localhost:3006 and test auth at localhost:54521. This uses Webpack and a separate `.next-timetable-tests` directory to preserve another dev server.
2. In another terminal, `node tests/timetable-ui.cjs`. Set `CHROME_PATH` if the Chromium executable differs from the local test installation.
3. Stop the test servers with Ctrl+C. The launcher restores the root TypeScript files that Next regenerates for the test dist directory.
4. `npm run lint`, `npm run typecheck`, `npm run build -- --webpack`, and the Node test command above.

## Limitations and handover

- Backend integration is pending. No live OCR, upload, storage, database, auth-account isolation or persistence behavior is certified by fixture tests.
- Drafts and images stay only in the current tab's timetable layout. Refresh/unload may lose them; the UI says so and dirty drafts have an unload warning. Management asks before replacing unsaved drafts. No localStorage persistence was added.
- Image preparation is intentionally lightweight. No deskew, perspective correction, PDF/HEIC decoding or recognition; browser camera behavior depends on device support.
- Same-day timetable sessions only. Backend owns conflict validation, version concurrency/effectivity, routine bounds and authoritative next-class calculations.
- Native dialog focus trapping and Escape behavior are used. Chromium viewport emulation is the test environment; physical devices, Safari/Firefox and a full screen-reader/WCAG audit are not certified.
- React memory state is not a replacement for backend persistence. Granular class/exception/details service interfaces are available; the editor currently submits whole drafts atomically for persistence.

No push or deployment was performed. Antigravity integration responsibilities and stable presentation files are detailed in `ANTIGRAVITY_HANDOVER.md`.

## Modified files

See `MODIFIED_FILES.txt` for the final checkpoint manifest. Primary additions: `src/app/timetable/`, `src/components/timetable/`, `src/lib/timetable/`, `src/styles/timetable.css`, test harness/fixtures/checks and these handover documents/screenshots. Existing changes are limited to timetable proxy coverage, test-output ignores, lint exclusions for generated output, and an optional test-only dist directory in Next config. No dependency changes or schema migrations.

## Final verification

Handover requested by the user during final verification. 90 actual-route and 108 populated-state responsive checks passed in observed runs (198 total). All 11 Node tests passed. Dialog centering and timeline-marker spacing were corrected after visual review. A later keyboard assertion exposed focus escaping the dialog; explicit focus wrapping was added and the focused browser check passed forward/reverse Tab, Escape, the college holiday state and reduced-motion behavior with zero browser exceptions. The full combined browser suite has NOT passed in one uninterrupted final run. Antigravity should rerun it after integration and final frontend corrections. No live backend integration has been verified.

Final handover build: `npm run build -- --webpack` passed after the dialog correction. Test readiness now scrolls visible images instead of mutating their loading attributes before hydration; this harness revision still needs an uninterrupted full rerun. The earlier hydration console warnings showed lazy/eager attribute mismatches caused by that test mutation, not a verified production defect.
