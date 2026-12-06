# Changelog

All notable changes to JomSubuh are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/).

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
