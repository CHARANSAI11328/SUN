# SunLetter

Phase 01 implements the public welcome page at `/` using Next.js App Router, strict TypeScript, Tailwind CSS, Lucide, and Motion.

## Development

Use Node.js 22 or newer. Run `npm ci`, then `npm run dev`. The server listens on port 3000. If the machine's default npm cache is unwritable, append `--cache /tmp/sun-npm-cache` to the install command.

Run `npm run lint`, `npm run typecheck`, and `npm run build` before committing. Use `npm start` to serve a production build.

## Design and assets

The first alphabetically named UI reference, `a_clean_pastel_cohesive_mobile_app_ui_mockup_col.png`, supplies the welcome screen composition. The supplied portrait sunrise bus illustration is used without cropping. Original PNG files remain in the source asset directory. Optimized WebP derivatives live in `public/assets`. Semantic palette tokens live in `src/styles/tokens.css`. Brand and future navigation settings live in `src/config/brand.ts`.

The welcome screen uses natural scrolling on small devices and a split composition above 899px. Safe area padding and reduced motion preferences are supported. The manifest and vector icon establish PWA branding. Offline caching and push notifications are future work.

## Phase 02 integration

Implement `/login` with real authentication, server-side session validation, accessible error handling, and redirects before enabling Get Started. Replace the unavailable button with navigation through the centralized login destination and remove its coming-soon explanation. No authentication route currently exists. Feature descriptions represent planned capabilities.
