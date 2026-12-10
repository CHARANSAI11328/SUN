# Antigravity handover: Phase 04-A

The timetable frontend is prepared for real integration. **The timetable module is not operational end to end.** No OCR engine, storage architecture, database schema, persistence, background jobs or deployment was implemented in this phase.

## Modify for integration

1. `src/lib/timetable/service.ts`: replace pending methods with authenticated transport. Keep typed result/error semantics; never return optimistic persistence acknowledgments.
2. `src/lib/timetable/types.ts`: coordinate necessary versioned contract extensions. Preserve weekday numbering, ISO dates, HH:mm local academic times and prepared-image crop coordinate meaning.
3. `src/app/timetable/layout.tsx`: optionally hydrate genuine initial draft/version/extraction state and reconcile the missing onboarding gate with the current checkout. Keep `requireUser()`.
4. `src/components/timetable/TimetableProvider.tsx`: inject a real client service if transport is separated into an adapter module. It already supports service and initial data injection.
5. `src/proxy.ts`: keep timetable routes inside auth session refresh. Add any backend endpoints under the existing security architecture.

## Keep presentation stable

`Primitives.tsx`, `ClassEditor.tsx`, `ImageWorkflow.tsx`, `ScheduleViews.tsx`, `TimetableEditor.tsx`, `TimetablePages.tsx` and `src/styles/timetable.css` should not need reconstruction to integrate data. Route page files are thin entry points. If granular class details must be fetched separately, enrich schedule entries in the adapter or connect the existing details interface at the container boundary.

## Backend requirements still pending

- Private image upload and content validation; real upload progress.
- Extraction jobs/results, real stages, timeouts, cancellation reconciliation and retry semantics.
- Draft/version/class/exception persistence, conflict checks and concurrency handling.
- Atomic confirmation and authoritative summary/next-class calculation.
- Active timetable and date-effective version selection for daily/weekly reads.
- Academic timezone and routine bounds validation, including day overrides.
- Owner authorization/RLS and final storage/security architecture.
- Reconcile Phase 03 documentation with absent onboarding route/components; do not redirect users into a 404.

## Integration acceptance checks

- Account A cannot read/write Account B's images, jobs, versions or entries.
- Upload/extraction errors retain the draft and original image; retry/cancel are real.
- A rejected save never shows confirmation; a committed save survives reload.
- Confirmation summary derives from saved academic sessions (excluding breaks/free periods as appropriate).
- Holidays, cancellations and replacements apply only on their dates; elapsed time never implies attendance.
- Version activation/archive/effective-date changes show success only after committed acknowledgments.
- A daily response supplies a complete version for editing; related-class navigation has complete subject relationships.
- Run the frontend checks and repeat live-service integration tests. Isolated fixture tests do not certify backend behavior.

See `FRONTEND_BACKEND_CONTRACT.md` for exact method signatures and lifecycle expectations, `SCREEN_INVENTORY.md` for routes, and `CODEX_FRONTEND_REPORT.md` for actual verification and limitations.
