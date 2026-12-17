# SunLetter

**A little sunshine in your everyday life.**

SunLetter is a mobile-first Progressive Web App (PWA) built for personalized student academic planning, timetable organization, and daily routine management.

- **Live App**: [https://sunletter.vercel.app](https://sunletter.vercel.app)

---

## Key Features

- **Authentication & Security**
  - Email/password sign-up and sign-in, Google OAuth, email verification, and password recovery powered by Supabase Auth and Row Level Security (RLS).
- **5-Step Personalized Onboarding (`/onboarding`)**
  - Guided pastel setup flow for personal name & live notification preview, notification vibes, timetable setup choice, setup confirmation summary, and completion.
- **Timetable Workspace (`/timetable`)**
  - **Image Upload & Local OCR**: Upload a timetable photo to private storage, crop/rotate/zoom in-browser, and extract classes locally via a `tesseract.js` Web Worker with editable review before confirmation.
  - **Manual Timetable Builder**: Create classes, labs, breaks, and free periods across weekdays with overlap validation, session splitting/merging, and draft saving.
  - **Daily & Weekly Views**: View today's classes, next upcoming session, and full weekly grid/list views in your timezone.
  - **Exceptions & Versioning**: Manage college holidays, cancelled classes, replacement sessions, effective dates, and archived timetable versions.
- **Personalized Dashboard (`/dashboard`)**
  - Dynamic time-of-day greeting, Today's Classes summary, Journey Mode shortcuts, Pending tasks checklist, and 5-tab navigation.
- **SUN AI Study Companion (`/sun-ai`)**
  - Conversational AI study assistant powered by Gemini (`GEMINI_API_KEY` / `gemini-3.5-flash-lite`), PDF/text study note extraction, and voice read-aloud (`speechSynthesis`) for commute learning.
- **Assignments & Deadlines (`/tasks`)**
  - Track assignments with due dates, subjects, status filters (`All`, `Pending`, `In Progress`, `Completed`), and live stats.
- **My Profile (`/profile`)**
  - Private profile photo upload, academic details editor, real progress stats, achievement badges, app theme switcher, and Web Push notification setup.
- **Installable PWA & Web Push**
  - Standards-compliant Progressive Web App with offline fallback, installable on Android Chrome, iOS Safari, and desktop browsers, with VAPID Web Push notifications.

---

## Tech Stack

- **Framework**: Next.js (App Router), React, TypeScript
- **Styling & UI**: Tailwind CSS, Lucide Icons, Motion
- **Backend & Storage**: Supabase (PostgreSQL, Row Level Security, Private Storage)
- **OCR Engine**: Tesseract.js (client-side Web Worker)
- **PWA & Push**: Web App Manifest, Service Worker (`public/sw.js`), Web Push (`web-push`)

---

## Getting Started

### Prerequisites

- Node.js 22+
- A Supabase project

### 1. Install Dependencies

```bash
npm ci
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and set your credentials:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
SITE_URL=http://localhost:3000
GEMINI_API_KEY=your_gemini_api_key
NEXT_PUBLIC_VAPID_PUBLIC_KEY=your_vapid_public_key
VAPID_PRIVATE_KEY=your_vapid_private_key
```

- `GEMINI_API_KEY` (and optional `GEMINI_MODEL`, defaulting to `gemini-3.5-flash-lite`) enables live SUN AI responses on `/sun-ai`.
- `NEXT_PUBLIC_VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` enable Web Push notifications via `/api/notifications/subscribe` and `/api/notifications/test`.

### 3. Apply Database Migrations

Run the SQL migrations in `supabase/migrations/` in order via the Supabase CLI or SQL Editor:

1. `202612090001_profiles.sql`
2. `202612090002_phase03_onboarding.sql`
3. `202612100001_dashboard_tasks.sql`
4. `202612100002_phase04_timetable.sql`
5. `202612100003_assignments_fields.sql`
6. `202612100004_push_subscriptions.sql`
7. `202612130001_onboarding_complete_flag.sql`

### 4. Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js development server on port `3000` |
| `npm run build` | Build the production application |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run TypeScript type checking |

## Recent Updates

- **Dynamic Local Greeting & Timezone Sync**: The dashboard greeting (`Good morning` / `Good afternoon` / `Good evening`) and date pill automatically adapt to the user's browser local time and sync `student_profiles.timezone`.
- **Instant Route Navigation**: Added `loading.tsx` streaming boundaries for `/dashboard`, `/tasks`, `/sun-ai`, and `/profile`.
- **Personalized Push Notifications**:
  - Sends a personalized welcome notification on first subscription (`/api/notifications/subscribe`).
  - Added `/api/notifications/dispatch` (authenticated via `Bearer <CRON_SECRET>`) to send individualized schedule and task reminders.
- **SUN AI Multi-Provider Chain**:
  - Supports **Groq** (`GROQ_API_KEY`, default `llama-3.3-70b-versatile`) → **OpenRouter** (`OPENROUTER_API_KEY`, default `meta-llama/llama-3.3-70b-instruct:free`) → **Gemini** (`GEMINI_API_KEY`, `gemini-2.5-flash-lite` / `gemini-2.5-flash` / `gemini-2.0-flash`).
  - Automatically includes the student's today's classes and open focus tasks in context.
  - Added quick-action study chips and a one-tap Copy button on AI responses.
