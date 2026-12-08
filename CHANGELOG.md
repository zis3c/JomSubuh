# Changelog

All notable changes to JomSubuh are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Owner support inbox for user-submitted support requests, with resolve and reopen actions.
- SEO baseline for `jomsubuh.tech`: canonical URLs, Open Graph and Twitter metadata, JSON-LD, `robots.txt`, `sitemap.xml`, PNG icons, and a real `404.html`.
- Self-hosted Plus Jakarta Sans with a preload hint, removing the Google Fonts request.
- Per-video Remotion exports for previews, thumbnails, and promo renders, documented in `video/README.md`.

### Changed

- Published videos now live under `public/videos/<name>/`. Remotion source shares theme, logo, and scene helpers, with `scenes/` and `components/` per video.
- The geofence radius is fixed server-side at 150m. Clients cannot request a larger radius.
- `/api/mosques` caches Overpass results per data center, tries mirrors sequentially, and applies a per-IP edge rate limit.
- Rate limiting uses PostgreSQL advisory locks and periodic cleanup. Daily verified records use a PostgreSQL row lock.
- The production Compose file binds the API to `127.0.0.1`, and the production env template sets `TRUST_PROXY_HEADERS=true`.
- Legal pages use clean URLs (`/privacy`, `/terms`, `/security`); the footer, sitemap, and README links were updated.
- Lenis smooth scrolling only runs on the landing page and respects `prefers-reduced-motion`.
- Documentation is English-only and uses the current `jomsubuh.tech` domain.

### Security

- Added `MAX_MOSQUES_PER_USER` (100 by default) and bounded the JAKIM zone cache.
- Removed the internal planning specification and old media blobs from Git history.
- Added tests for server-controlled geofence radius and the per-user mosque limit.

### Fixed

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
