# SunLetter — Phase 03 Project Handover Audit

## 1. Repository Overview & Git History

- **Product**: SunLetter (*"A little sunshine in your everyday life."*)
- **Repository**: `https://github.com/CHARANSAI11328/SUN` (branch `main`, HEAD `8557b94`)
- **Framework & Tooling**:
  - Next.js `16.5.1` (`^16.0.0`, App Router, Turbopack)
  - React `19.0.0` & React DOM `19.0.0`
  - TypeScript `5.7+` (`strict: true`)
  - Tailwind CSS `^4.0.0` (`@tailwindcss/postcss`) + semantic CSS variables in `src/styles/tokens.css`
  - `lucide-react` `^0.468.0`, `motion` `^12.0.0`
  - `@supabase/ssr` `^0.12.7`, `@supabase/supabase-js` `^2.120.0`
  - `@playwright/test` `^1.58.0` (devDependency)
  - Android mobile wrapper already added in current workspace: `@capacitor/core`, `@capacitor/android`, `@capacitor/cli`, `capacitor.config.ts`, `android/`, `mobile-shell/` (added locally to test APK delivery; excluded from ESLint in `eslint.config.mjs`).

### Commit History Inspected
1. `42f4c1b` — Added original pastel illustrations (`StudySakhi_Complete_Visual_Assets/Raw Assets/*.png`, 10 files) and 2 UI reference mockups (`StudySakhi_Complete_Visual_Assets/UI References/*.png`).
2. `807fb1a` — Phase 01: Implemented public welcome page (`/`), design tokens (`src/styles/tokens.css`), brand config (`src/config/brand.ts`), `Logo`, `Button`, `Landing`, `public/icons/sunletter.svg`, `public/manifest.webmanifest`, `public/assets/botanical.webp`, `public/assets/sunrise-bus-journey.webp`, and 9 viewport screenshots (`docs/screenshots/320.png`–`1920.png`).
3. `8557b94` — Phase 02: Implemented Supabase authentication pages (`/login`, `/signup`, `/forgot-password`, `/reset-password`, `/verify-email`), `/auth/callback`, `/auth/complete`, `src/lib/auth/{config,server,actions}.ts`, `src/proxy.ts`, `supabase/migrations/202612090001_profiles.sql`, `public/assets/verification-reminder.webp`, `tests/auth-ui.cjs`, and 10 auth viewport screenshots (`docs/screenshots/auth-*.png`).

---

## 2. Implemented vs. Incomplete Features

### Fully Implemented in Code (Phases 01 & 02)
- Responsive public welcome page (`/`) with mobile scrolling (`<= 899px`), desktop split grid (`>= 900px`), safe-area insets, reduced-motion support, and accessible skip link.
- Five authentication views (`/login`, `/signup`, `/forgot-password`, `/reset-password`, `/verify-email`) sharing `AuthLayout`, `AuthPage`, `AuthForm`, `PasswordInput`, and `GoogleButton`.
- Server-side Supabase authentication (`authenticate`, `googleSignIn`, `logout`), `HttpOnly`/`SameSite=Lax` cookie session management (`authClient`), `requireUser()` session + verified email guard, fixed-destination callback (`/auth/callback`), recovery authorization cookie (`sunletter-recovery`), and session refresh proxy (`src/proxy.ts`).
- SQL migration `202612090001_profiles.sql` defining `public.profiles` (`id`, `full_name`, `avatar_url`, `onboarding_completed`, timestamps), RLS (`Read own profile`, `Edit own profile`), restricted column grants (`UPDATE (full_name, avatar_url)`), and `auth.users` insert trigger + backfill.

### Partially Implemented / Deferred to Phase 03+
- **`/auth/complete` (`src/app/auth/complete/page.tsx`)**: Verifies session and reads `profiles.full_name, onboarding_completed`, renders `futureDestination(profile.onboarding_completed)` (`/onboarding` or `/dashboard`) as static text, and stays on `/auth/complete` with a `Sign out` button.
- **`src/proxy.ts` matcher**: Currently matches `/login`, `/signup`, `/verify-email`, `/forgot-password`, `/reset-password`, and `/auth/:path*`; does not yet cover `/onboarding` or `/api/onboarding/:path*`.
- **Latent Phase 02 Bug Discovered & Fixed (`src/components/auth/AuthPage.tsx`)**: `resetAllowed` was initialized to `false` for all modes rather than `mode !== "reset-password"`. Because Phase 02 only ran browser checks without Supabase credentials (`!configured`), the bug was hidden; once Supabase credentials were supplied, the submit button on `/login`, `/signup`, `/forgot-password`, and `/verify-email` stayed disabled (`!resetAllowed`). Fixed in Phase 03 by initializing `let resetAllowed = mode !== "reset-password"`.
- **Visual Assets**: Only 3 of the 10 raw PNG illustrations (`botanical`, `sunrise-bus-journey`, `verification-reminder`) were converted into `public/assets/*.webp`. The remaining 7 illustrations for onboarding, study planner, books, progress ring, timetable upload/confirmation, and error state reside only in `StudySakhi_Complete_Visual_Assets/Raw Assets/`.
- **Onboarding & Student Data**: No `/onboarding` route, onboarding components, student tables, notification preference tables, or private avatar storage bucket exist yet.

---

## 3. Environment, Configuration & Outstanding Issues

1. **Missing `.env.local`**: No Supabase credentials (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SITE_URL`) exist in the local environment (`authConfig()` returns `null`). Until provided, Supabase Auth, Postgres RLS, and Storage cannot be exercised against a live Supabase cloud instance (Docker / local Supabase CLI stack is also absent on this machine).
2. **Database Contract & `profiles.onboarding_completed` Security**:
   - `202612090001_profiles.sql` intentionally revokes `UPDATE` on `onboarding_completed` from `authenticated` so clients cannot self-certify completion.
   - Phase 03 must introduce a `SECURITY DEFINER` PostgreSQL RPC (`public.complete_student_onboarding()`) that verifies all required onboarding records exist and pass constraints for `auth.uid()` before atomically setting `profiles.onboarding_completed = true` and `onboarding_progress.status = 'completed'`.
3. **Private Avatar Storage Compatibility**:
   - `public.profiles.avatar_url` has a strict `CHECK` constraint (`avatar_url ~ '^https://'`).
   - Private Supabase Storage objects stored in a private `avatars` bucket should be tracked by object path (`avatar_storage_path` on `student_profiles`) and served exclusively via an authenticated, `no-store` server route (`/api/onboarding/avatar`), avoiding public bucket URLs or breaking existing OAuth avatar URL handling.
4. **Legacy StudySakhi Naming**: Raw asset folders/mockups contain legacy `StudySakhi` labels and sample persona data (`Hruthi Bharathi`, `ABC Institute of Technology`). All Phase 03 code, placeholders, and copy must strictly use **SunLetter** branding and neutral, non-personalized placeholders.
5. **Phase 03 Integration Boundaries**:
   - `AGENTS.md` requires consulting `node_modules/next/dist/docs/` for Next.js 16 conventions (`proxy.ts`, Server Actions, Route Handlers).
   - Phase 03 ends at the verified setup completion state (`"You're all set for a brighter day!"`); `/dashboard`, OCR timetable parsing, study schedule generation, and push/letter delivery remain reserved for Phase 04+.
