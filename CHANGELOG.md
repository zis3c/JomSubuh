# Changelog

All notable changes to JomSubuh are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.2.0] - 2026-12-09

### Added

- Single active-tab guard. A second tab gets a take-over screen; browser tabs and the installed app use separate locks, and a stale lock expires after 20 seconds.
- PWA device sessions are labelled `PWA · <browser> · <OS>` so they are easy to tell apart from browser sessions.
- PWA sign-in code for every installed app (iOS, Android, desktop). Enter submits the code.
- Shared `beforeinstallprompt` handling between the landing install section and the install banner.
- Biome lint, `.editorconfig`, a CI lint step, a video typecheck job, and dependency audits.
- Code of Conduct and private vulnerability reporting. Dependabot now covers the video package and Docker; GitHub Actions are pinned by commit SHA.
- Regression tests for the daily check-in lock and second-tab take-over.
- The full 60-zone JAKIM list in `src/services/jakimZones.json`, used for zone names and labels when the zone API returns any Malaysian zone code.
- Owner support inbox for user-submitted support requests, with resolve and reopen actions.
- SEO baseline for `jomsubuh.tech`: canonical URLs, Open Graph and Twitter metadata, JSON-LD, `robots.txt`, `sitemap.xml`, PNG icons, and a real `404.html`.
- Self-hosted Plus Jakarta Sans with a preload hint, removing the Google Fonts request.
- Per-video Remotion exports for previews, thumbnails, and promo renders, documented in `video/README.md`.

### Changed

- PWA handoff copy is browser-neutral and the instruction link always points at `https://jomsubuh.tech`. The code flow remains available for all installed apps.
- Alerts, status pills, and owner messages adapt to the light and dark themes.
- The check-in button is disabled once a record exists for the day (`Sudah Direkod`); only `rejected` records allow another attempt.
- The Subuh badges list shows a bottom fade while more badges can be scrolled into view.
- Landing navigation is centred and hidden below 1024px; the dashboard header height, profile control, and bottom spacing were aligned with the rest of the UI.
- The landing page credits OpenStreetMap contributors and names OpenStreetMap as the mosque data source.
- `/api/mosques` races the Overpass mirrors in parallel (fastest healthy mirror wins), with a radius-bounded Photon fallback and a best-effort per-IP edge limit.
- Backend runtime dependencies are pinned, and test/lint tools moved to `backend/requirements-dev.txt`.
- TypeScript 7, Biome, and the expanded CI pipeline. Documentation now covers the current location and mosque discovery flow.
- Published videos now live under `public/videos/<name>/`. Remotion source shares theme, logo, and scene helpers, with `scenes/` and `components/` per video.
- The geofence radius is fixed server-side at 150m. Clients cannot request a larger radius.
- Rate limiting uses PostgreSQL advisory locks and periodic cleanup. Daily verified records use a PostgreSQL row lock.
- The production Compose file binds the API to `127.0.0.1`, and the production env template sets `TRUST_PROXY_HEADERS=true`.
- Legal pages use clean URLs (`/privacy`, `/terms`, `/security`); the footer, sitemap, and README links were updated.
- Lenis smooth scrolling only runs on the landing page and respects `prefers-reduced-motion`.
- Documentation is English-only and uses the current `jomsubuh.tech` domain.

### Security

- Dependabot alerts and security updates are enabled. Secret scanning, push protection, Gitleaks, and CodeQL run on the repository, and `main` is protected against force-push and deletion.
- The build-time `glob`/`minimatch` advisories are cleared with a `glob` override.
- Added `MAX_MOSQUES_PER_USER` (100 by default) and bounded the JAKIM zone cache.
- Removed the internal planning specification and old media blobs from Git history.
- Added tests for server-controlled geofence radius and the per-user mosque limit.

### Fixed

- Yellow warning messages are readable in the light theme.
- Calendar tooltips are no longer painted under the calendar, and the dashboard no longer produces a horizontal scrollbar.
- A stale tab lock no longer blocks a reinstalled PWA.
- Badge check details no longer leave a large gap between records.
- Removed the unused `offline.html` and its dead retry button.
- Consolidated duplicate favicon and icon references.

## [0.1.0] - 2026-12-06

### Added

- Subuh-only attendance flow with live camera capture, JAKIM window checks, a 150m geofence, and one verified record per day.
- Google SSO, device sessions, account export, account deletion, and iOS PWA handoff codes.
- Streak tracking, 23 badge levels, monthly summary export, and an owner review panel.
- Cloudflare Pages frontend, FastAPI backend, PostgreSQL production deployment, and Docker setup.
- Automated tests for the frontend, backend, migrations, and browser flows.

### Security

- Server-side attendance verification with one-time capture nonces and duplicate image checks.
- Bounded JSON and image uploads, production configuration checks, strict CORS, security headers, and database-backed rate limits.
- Non-root production container and daily database backups.
