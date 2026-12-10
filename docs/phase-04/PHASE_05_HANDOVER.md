# SunLetter Phase 05 — Handover

## Available Timetable Contracts for Phase 05

- **`src/lib/timetable/dashboardQueries.ts`**
  - `getMorningTimetableSummary(client, userId, date?)`: Returns the active timetable version, timezone-aware today's date, `todayClasses` (with exceptions applied via `scheduleForDate`), `nextClass`, `currentClass`, and college start/end summary.
- **`src/lib/timetable/serverRepository.ts`**
  - `getActiveVersion(client, userId)`
  - `getDailySchedule(client, userId, date)`
  - `getWeeklySchedule(client, userId, weekStart)`
  - `computeTimetableSummary(entries, timezone)`

## Notes for Next Phase

- `/onboarding` routes/components were removed in `e017328`; authentication currently routes to `/dashboard`. Do not redirect users to `/onboarding` unless onboarding UI is reintroduced.
- Actual push notifications, study schedule generation, and personalized letter delivery remain out of scope until Phase 05+.
