# SunLetter — Phase 03 Implementation Plan

## 1. Visual Design System & Assets

- **Primary Visual Reference**: `StudySakhi_Complete_Visual_Assets/UI References/a_clean_pastel_cohesive_mobile_app_ui_mockup_col.png` combined with existing Phase 01/02 tokens (`#A58BCB`, `#8065A4`, `#F5C979`, `#E8B9C5`, `#ADC5A3`, `#FFF9EF`, `#302839`, `#756B80`).
- **Asset Preparation**: Convert the remaining original illustrations from `StudySakhi_Complete_Visual_Assets/Raw Assets/` to optimized `.webp` files under `public/assets/`:
  - `study-planner-latte.webp` (Personal Introduction & Routine accent)
  - `books-potted-plant.webp` (Academic Information)
  - `study-progress-ring.webp` (Study Preferences & Loading state)
  - `sunset-bus-banner.webp` (Travel Routine banner)
  - `timetable-upload.webp` (Timetable Preparation)
  - `timetable-confirmed.webp` (Completion state / future contract preview)
  - `worried-cloud.webp` (Error state)
- **Typography & Layout**:
  - Preserve `Georgia, serif` headings (`30px–36px`) and `Arial, Helvetica, sans-serif` body copy, warm cream/pastel gradient backdrop, soft rounded cards (`18px–22px` radius), `1px solid #d9cde0` borders, and restrained `#8065a4` shadows.
  - Mobile (`<= 899px`): Centered single-column flow with top progress bar (`1 of 7` ... `7 of 7`), Back arrow, card surfaces, sticky-friendly / comfortable bottom actions, safe-area insets, and >= 44px touch targets.
  - Tablet/Desktop (`>= 768px` / `>= 900px`): Balanced two-column split (`OnboardingLayout`) featuring context story, original frame illustration, and live summary cards alongside the focused form panel (avoiding stretched mobile inputs).

## 2. Database Architecture (`supabase/migrations/202612090002_phase03_onboarding.sql`)

All new tables link `user_id` to `public.profiles(id) ON DELETE CASCADE`, enforce strict `CHECK` constraints, reuse `public.touch_profile()` (or dedicated `touch_updated_at()` trigger), and enable **Row Level Security** (`SELECT`, `INSERT`, `UPDATE`, `DELETE` scoped to `(select auth.uid()) = user_id` for `authenticated` only; zero `anon` privileges):

1. `public.student_profiles` (`user_id` PK, `preferred_name`, `preferred_language` `('en'|'te')`, `avatar_storage_path`, `institution_name`, `degree`, `department`, `academic_year`, `semester`, `section`, `timezone`, timestamps).
2. `public.daily_routines` (`user_id` PK, `wake_up_time`, `bedtime`, `college_start_time`, `college_end_time`, `breakfast_time`, `lunch_time`, `dinner_time`, `after_college_rest_minutes`, `working_days` `smallint[]`, `day_specific_overrides` `jsonb`, timestamps).
3. `public.commute_preferences` (`user_id` PK, `travel_method`, `morning_departure`, `morning_arrival`, `evening_departure`, `evening_arrival`, `learning_preferences` `text[]`, `day_specific_overrides` `jsonb`, timestamps). Commute durations are calculated dynamically from timings rather than stored redundantly.
4. `public.study_preferences` (`user_id` PK, `daily_study_target_minutes`, `session_duration_minutes`, `break_duration_minutes`, `preferred_study_time`, `learning_methods` `text[]`, `academic_priorities` `text[]`, `weekend_preferences` `jsonb`, `energy_based_planning_enabled`, timestamps).
5. `public.notification_preferences` (`id` UUID PK, `user_id`, `category`, `enabled`, `preferred_time`, `applicable_days` `smallint[]`, `scheduling_preference`, timestamps, `UNIQUE (user_id, category)`).
6. `public.notification_settings` (`user_id` PK, `globally_enabled`, `quiet_hours_enabled`, `quiet_hours_start`, `quiet_hours_end`, `timezone`, `frequency_preferences`, timestamps).
7. `public.onboarding_progress` (`user_id` PK, `current_step` `1..8`, `completed_steps` `smallint[]`, `timetable_setup_preference`, `has_timetable_image`, `status` `('not_started'|'in_progress'|'completed')`, `completed_at`, `updated_at`).
8. **Private Storage Bucket & Policies**: Create private `avatars` bucket (`public = false`, 5 MB limit, MIME allowlist `image/jpeg`, `image/png`, `image/webp`) with RLS policies on `storage.objects` confining `SELECT`, `INSERT`, `UPDATE`, `DELETE` to `bucket_id = 'avatars' AND (storage.foldername(name))[1] = (select auth.uid())::text`.
9. **Atomic Completion RPC**: `public.complete_student_onboarding()` (`SECURITY DEFINER`, `search_path = ''`, granted to `authenticated`) validates required student profile, routine, commute, study, notification settings, and timetable preference rows before setting `onboarding_progress.status = 'completed'` and `public.profiles.onboarding_completed = true` inside one transaction.

## 3. Application Modules & Route Integration

- **Domain & Pure Logic (`src/lib/onboarding/`)**:
  - `types.ts`: Strongly typed interfaces for all 7 frames, weekday codes (`1..7`), language codes, travel methods, 11 notification categories, completion summary.
  - `time.ts`: Midnight-crossing duration math (`minutesBetween(start, end)`), daily/weekly commute duration calculation across `working_days` + `day_specific_overrides`, formatted duration labels (`3 hr 30 min`), routine summary timeline builder, timezone helpers.
  - `validation.ts`: Strict server-and-client validators for every frame (field lengths, time format `HH:MM`, weekday bounds, mutually exclusive travel activities, mutually exclusive/valid notification constraints, file magic-byte/MIME/size checks).
  - `defaults.ts`: Neutral initial blank/structural defaults (never prefilled with personal names, colleges, or fake schedules; personalized letters strictly `enabled: false` by default).
  - `repository.ts`: Server-only Supabase queries (`loadOnboardingState`, per-step transactional upserts, atomic `completeOnboarding`), never trusting client `user_id`.
  - `actions.ts`: Next.js Server Actions (`saveOnboardingStepAction`, `completeOnboardingAction`, `reopenOnboardingEditAction`) calling `requireUser()`, validating inputs, persisting via `repository.ts`, returning structured state, and revalidating `/onboarding`.
- **Private Avatar API (`src/app/api/onboarding/avatar/route.ts`)**:
  - `GET`: Authenticates with `requireUser()`, reads user's `avatar_storage_path`, streams bytes with `Cache-Control: private, no-store` (or falls back gracefully if none).
  - `POST`: Authenticates, validates size (`<= 5 MB`) and binary signature (JPEG/PNG/WebP), replaces previous object cleanly, updates `student_profiles.avatar_storage_path`.
  - `DELETE`: Authenticates, deletes stored object in `avatars` bucket, clears `student_profiles.avatar_storage_path` and `profiles.avatar_url`.
- **Auth & Middleware Integration**:
  - Update `src/proxy.ts` matcher to include `/onboarding`, `/onboarding/:path*`, and `/api/onboarding/:path*`.
  - Update `src/app/auth/complete/page.tsx`: redirect `onboarding_completed === false` to `/onboarding`, and when `true`, link cleanly to `/onboarding` summary or render the verified setup completion view.
  - Protect `src/app/onboarding/page.tsx` with `requireUser()` and load persisted state so returning users resume at `current_step` (`1..7`) or view the completion screen when `onboarding_completed === true` (with explicit `"Edit Details"` mode to edit any previous step).

## 4. Reusable UI Components (`src/components/onboarding/`)

- `OnboardingLayout.tsx`, `OnboardingProgress.tsx`, `StepNavigation.tsx`
- `FormField.tsx`, `ValidationMessage.tsx`, `LoadingState.tsx`, `ErrorState.tsx`
- `TimePicker.tsx`, `WeekdaySelector.tsx`, `PreferenceCard.tsx`, `MultiSelectGroup.tsx`, `DurationSelector.tsx`
- `ProfileImageUploader.tsx`, `NotificationPreferenceRow.tsx`, `RoutineSummary.tsx`, `CommuteSummary.tsx`
- Individual Frames: `Frame01Personal.tsx` ... `Frame07Timetable.tsx`, `OnboardingCompletion.tsx`, and orchestrator `OnboardingFlow.tsx`.

## 5. Verification Plan

1. Unit tests for time/midnight math, travel duration calculations, validation edge cases, and mutually exclusive toggles (`tests/onboarding-logic.test.mjs`).
2. Auth guard check against unconfigured runtime (`/onboarding` -> `/login`, `/api/onboarding/avatar` -> `401`).
3. Browser & Playwright functional verification across all 9 viewports (`320×568`, `360×800`, `390×844`, `393×852`, `430×932`, `768×1024`, `1024×768`, `1440×900`, `1920×1080`) using an isolated local Supabase test harness (`tests/onboarding-ui.cjs`) so the real Next.js app exercises full persistence, resume-on-reload, editing previous steps, avatar upload/removal, midnight & no-commute behavior, validation failures, duplicate submission prevention, completion summary, and logout.
4. `npm run lint`, `npm run typecheck`, `npm run build`, and live Antigravity browser agent visual review against `a_clean_pastel_cohesive_mobile_app_ui_mockup_col.png`.
