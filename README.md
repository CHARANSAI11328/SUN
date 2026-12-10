# SunLetter

**Live Website**: https://sunletter.vercel.app

Phase 01–03 implement the public welcome page (`/`), Supabase authentication (`/login`, `/signup`, `/forgot-password`, `/reset-password`, `/verify-email`, `/auth/callback`, `/auth/complete`), and the complete 7-step personalized student onboarding experience (`/onboarding`) using Next.js App Router, strict TypeScript, Tailwind CSS, Lucide, Motion, and Supabase.

## Development

Use Node.js 22 or newer. Run `npm ci`, then `npm run dev`. The server listens on port `3000`.

Run `npm run lint`, `npm run typecheck`, `npm run build`, `node --test tests/onboarding-logic.test.mjs`, and `node tests/onboarding-ui.cjs` to verify code quality, onboarding domain math, and browser/responsive UI behavior. Use `npm start` to serve a production build.

## Database & Authentication Setup

1. Configure `.env.local` from `.env.example` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SITE_URL`).
2. Follow [docs/authentication-setup.md](docs/authentication-setup.md) for Supabase Auth, Google OAuth, and email templates.
3. Apply both migrations in order via the Supabase SQL Editor or Supabase CLI:
   - `supabase/migrations/202612090001_profiles.sql`
   - `supabase/migrations/202612090002_phase03_onboarding.sql`

## Phase 03 Onboarding

- **Route**: `/onboarding` (protected by `src/proxy.ts` and `requireUser()`).
- **Frames 01–07**: Personal Introduction (including private Supabase Storage avatar upload/removal via `/api/onboarding/avatar`), Academic Information, Daily Routine (midnight-crossing & day-specific overrides), Travel Routine (auto-calculated daily/weekly durations & no-commute handling), Study Preferences, Notification Preferences (10 routine reminders + opt-in Personalized Letters), and Timetable Preparation.
- **Completion**: Atomic verification and setup finalization via `public.complete_student_onboarding()`, storing completion status in `public.profiles` and `public.onboarding_progress`.
- **Handover & Reports**:
  - [Phase 03 Handover](docs/PHASE_03_HANDOVER.md)
  - [Phase 03 Implementation Plan](docs/PHASE_03_IMPLEMENTATION_PLAN.md)
  - [Phase 03 Verification Report](docs/PHASE_03_REPORT.md)
  - [Phase 04 Integration Contract](docs/PHASE_04_INTEGRATION_CONTRACT.md)

## Phase 04-A Timetable Frontend

The authenticated `/timetable` workspace includes setup, browser image preparation, manual/review editing, daily/weekly views, class details, date exceptions and version management. OCR, storage and timetable persistence remain explicitly integration-pending; confirmation is shown only after a real persistence acknowledgment. No timetable fixtures are imported by production routes.

- [Frontend report and verification](docs/phase-04/CODEX_FRONTEND_REPORT.md)
- [Frontend/backend contract](docs/phase-04/FRONTEND_BACKEND_CONTRACT.md)
- [Screen inventory](docs/phase-04/SCREEN_INVENTORY.md)
- [Antigravity handover](docs/phase-04/ANTIGRAVITY_HANDOVER.md)

Run `node --test tests/timetable-logic.test.mjs` for domain checks. Start `node tests/timetable-serve.cjs`, then run `node tests/timetable-ui.cjs` in another terminal for isolated browser verification. The harness does not use live accounts. The report documents the current checkout's missing onboarding UI and local Windows build restrictions.

## Android Companion Shell (Capacitor)

An optional Capacitor Android wrapper (`com.sunletter.app`) lives under `android/`, `capacitor.config.ts`, and `mobile-shell/` for previewing the live server (`http://localhost:3000` via `adb reverse` or local Wi-Fi) on connected Android devices (`npm run android:sync`, `npm run android:apk`, `npm run android:install`).
