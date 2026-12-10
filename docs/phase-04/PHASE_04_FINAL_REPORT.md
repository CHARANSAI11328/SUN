# SunLetter Phase 04 — Final Report

## Delivered Scope

- **Phase 04-A Frontend (Codex)**: 12 screens across `/timetable/*` preserved without visual redesign.
- **Phase 04-B Backend & Integration (Antigravity)**:
  - Version-controlled Supabase migration `supabase/migrations/202612100002_phase04_timetable.sql` applied to `xlocpuljdbfyozykivwe`.
  - Private `timetables` Storage bucket (10 MiB, `public = false`, user-scoped RLS).
  - Real zero-cost local OCR (`tesseract.js` Web Worker + contrast preprocessing + bounding-box/line structured parser `src/lib/timetable/parser.ts`).
  - 10 authenticated API route handlers under `src/app/api/timetable/**`.
  - Full `TimetableService` implementation (`src/lib/timetable/clientService.ts`) wired into `src/lib/timetable/service.ts` and `src/proxy.ts`.
  - Phase 05 query contract (`src/lib/timetable/dashboardQueries.ts`).

## Environment Variables Required

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SITE_URL`

## Build & Deployment Note

- On Windows, `npm run build -- --webpack` is used instead of Turbopack due to Windows loopback-worker `EACCES`.
- Local Git checkpoint only; not pushed or deployed without explicit user authorization.
