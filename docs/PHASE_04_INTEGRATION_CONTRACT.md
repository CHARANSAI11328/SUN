# SunLetter — Phase 04 Integration Contract

This document defines the exact database, route, storage, and domain contracts established by Phase 03 for Phase 04 (Dashboard, Timetable Processing, Study Planning & Notifications).

---

## 1. Entry Routing & Auth Contract

- **`requireUser()` (`src/lib/auth/server.ts`)**: Returns `{ client, user }` for authenticated, email-verified users and redirects unauthenticated/unverified requests to `/login` or `/verify-email`.
- **Onboarding Gate**:
  - Check `public.profiles.onboarding_completed`:
    - `false` -> redirect to `/onboarding`.
    - `true` -> allow `/dashboard` (once implemented in Phase 04) or `/timetable/setup`.
  - Update `src/lib/auth/config.ts` (`futureDestination`) and `/onboarding` completion redirects only when `/dashboard` and timetable routes are implemented.

---

## 2. Timetable Setup Contract (`public.onboarding_progress`)

Phase 03 persists the user's timetable setup intent without processing images or fabricating classes:

- **`onboarding_progress.timetable_setup_preference`**:
  - `'image_upload'`: Launch Phase 04 timetable image upload & OCR verification workflow (`has_timetable_image = true`).
  - `'manual_entry'`: Launch Phase 04 manual weekly schedule builder.
  - `'setup_later'`: Route user to Phase 04 Dashboard with a non-blocking prompt to add classes later.
- **Working Days Alignment**: Read `daily_routines.working_days` (`1 = Mon ... 7 = Sun`) and `daily_routines.college_start_time` / `college_end_time` + `day_specific_overrides` as the authoritative weekly grid bounds for Phase 04 timetable parsing and validation.

---

## 3. Persisted Student Data Contracts

All queries must run with the authenticated server client (`authClient`) under RLS (`(select auth.uid()) = user_id`):

- **`public.student_profiles`**: `preferred_name`, `preferred_language` (`'en' | 'te'`), `avatar_storage_path`, `institution_name`, `degree`, `department`, `academic_year`, `semester`, `section`, `timezone`.
- **`public.daily_routines`**: Sleep/wake bounds (`wake_up_time`, `bedtime`), college hours, optional meals, `after_college_rest_minutes`, `working_days`, `day_specific_overrides` (`{ [weekday]: { collegeStartTime, collegeEndTime } }`).
- **`public.commute_preferences`**: `travel_method` (`'none'` skips commute), morning/evening departure & arrival times, `learning_preferences`, `day_specific_overrides`. Compute commute durations dynamically with `calculateCommuteMetrics` (`src/lib/onboarding/time.ts`).
- **`public.study_preferences`**: `daily_study_target_minutes`, `session_duration_minutes`, `break_duration_minutes`, `preferred_study_time`, `learning_methods`, `academic_priorities`, `weekend_preferences`, `energy_based_planning_enabled`.
- **`public.notification_settings` & `public.notification_preferences`**:
  - Phase 04 push delivery must honor `globally_enabled`, `quiet_hours_enabled` (`quiet_hours_start`..`quiet_hours_end`), `timezone`, and per-category `enabled`, `preferred_time`, `applicable_days`, `scheduling_preference`.
  - **Personalized Letters (`category = 'personalized_letters'`)**: Must only enable authoring/delivery workflows when `enabled === true` AND an authorized explicit sender/channel architecture is introduced in a future phase.
- **Private Avatar Access**: Always serve uploaded avatars via authenticated `GET /api/onboarding/avatar` (never mark the `avatars` Storage bucket public).

---

## 4. Next Steps Checklist for Phase 04

1. Confirm live Supabase project has both `202612090001_profiles.sql` and `202612090002_phase03_onboarding.sql` applied.
2. Add Phase 04 timetable storage bucket & `timetable_entries` / `subjects` tables with matching RLS policies.
3. Implement `/dashboard` and `/timetable` routes, then update `src/app/auth/complete/page.tsx` and `/onboarding` completion navigation to point completed users to `/dashboard`.
