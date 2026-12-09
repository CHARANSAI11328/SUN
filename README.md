# SunLetter

Phase 01 implements the public welcome page at `/` using Next.js App Router, strict TypeScript, Tailwind CSS, Lucide, and Motion.

## Development

Use Node.js 22 or newer. Run `npm ci`, then `npm run dev`. The server listens on port 3000. If the machine's default npm cache is unwritable, append `--cache /tmp/sun-npm-cache` to the install command.

Run `npm run lint`, `npm run typecheck`, and `npm run build` before committing. Use `npm start` to serve a production build.

## Design and assets

The first alphabetically named UI reference, `a_clean_pastel_cohesive_mobile_app_ui_mockup_col.png`, supplies the welcome screen composition. The supplied portrait sunrise bus illustration is used without cropping. Original PNG files remain in the source asset directory. Optimized WebP derivatives live in `public/assets`. Semantic palette tokens live in `src/styles/tokens.css`. Brand and future navigation settings live in `src/config/brand.ts`.

The welcome screen uses natural scrolling on small devices and a split composition above 899px. Safe area padding and reduced motion preferences are supported. The manifest and vector icon establish PWA branding. Offline caching and push notifications are future work.

## Authentication

Phase 02 adds Supabase authentication pages and server-side sessions. Follow [the setup guide](docs/authentication-setup.md) to configure environment variables, email templates, Google OAuth, and the profile migration. The UI displays an explicit unavailable state until configuration is supplied. See [Phase 02 verification](docs/phase-02-report.md) for actual test coverage and limitations.
