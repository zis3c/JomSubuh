# Architecture

## Overview

JomSubuh is a Subuh-only Progressive Web App (PWA) with a Python FastAPI backend. It supports any surau or mosque, not a fixed campus or mosque. The assumed scale is under 200 active users, with SQLite for local development and PostgreSQL for production. The Docker image runs one uvicorn worker; 200 simultaneous photo check-ins is a separate capacity target and needs its own load test.

Frontend: React 19, TypeScript 6, Vite 8, Tailwind CSS 4, and `vite-plugin-pwa` (Workbox).

Backend: Python 3.12, FastAPI, SQLAlchemy 2, Alembic, Pillow, Google OIDC, and PyJWT.

Storage: SQLite or PostgreSQL for records, and a private Cloudflare R2 bucket (or a private local folder) for evidence when raw storage is enabled.

## High-level flow

```text
Mobile browser / installed PWA
  |  HTTPS fetch to /v1/*
  v
FastAPI backend
  |-- SQLAlchemy -> SQLite (dev) or PostgreSQL (prod)
  |-- JAKIM API (api.waktusolat.app) for Subuh and Syuruk times
  |-- OpenStreetMap Overpass for nearby mosques and registry checks
  |-- Google OIDC for sign-in
  `-- Cloudflare R2 or backend/local_evidence for raw evidence (optional)

Cloudflare Pages
  |-- static PWA assets, `_headers`, and `404.html`
  `-- /api/mosques Pages Function: cached Overpass proxy with a per-IP edge rate limit
```

## Frontend

- `src/features/landing/`: public landing page. Copy is in `landingContent.ts`.
- `src/features/auth/`: Google Sign-In button.
- `src/features/checkin/`: live camera modal, SHA-256, and evidence submission.
- `src/features/dashboard/`: overview card, monthly calendar, streaks, settings, profile menu, owner inspector, and streak passport.
- `src/services/jakimApi.ts`: JAKIM zone detection, Subuh window, and live countdown.
- `src/services/mosqueFinder.ts`: geolocation and OpenStreetMap Overpass search.
- `src/services/apiClient.ts`: same-origin API client, cookie session, date export, and client error reporting.
- `src/styles/theme.ts`: shared light/dark class helpers.
- `vite.config.ts`: Vite build, PWA/Workbox, CSP and `_headers` generation, a real `404.html`, and a dev-only clean-URL rewrite.

The frontend does not persist the session token in `localStorage`. It uses the `HttpOnly` cookie and keeps a non-sensitive cached profile for faster rendering. A legacy Bearer token is migrated to a cookie on the first `GET /v1/auth/me`.

## Backend

- `backend/app/auth.py`: Google OIDC verification, JWT creation, cookie session, per-device `UserSession`, and token revocation.
- `backend/app/main.py`: app setup, request size limits, security headers, JSON request logging, health checks, and client error reporting.
- `backend/app/routers/`: auth, attendance, owner, and support endpoints.
- `backend/app/helpers.py`: shared formatting, audit, handoff hashing, and daily-record checks.
- `backend/app/verification.py`: image validation, SHA-256, 64-bit perceptual hash, Haversine geofence, and Subuh window checks.
- `backend/app/jakim.py`: server-side JAKIM zone and prayer-time lookup with a short cache. The server does not trust client-supplied prayer times in production.
- `backend/app/mosque_registry.py`: OpenStreetMap Overpass check for mosque coordinates, with a 30-day refresh.
- `backend/app/rate_limit.py`: database-backed sliding-window limiter shared by all workers. PostgreSQL advisory locks serialize each bucket, and a periodic cleanup removes old rows. Forwarded IP headers are trusted only when `TRUST_PROXY_HEADERS=true`.
- `backend/app/storage.py`: private R2 or local evidence storage with opaque keys.
- `backend/app/streak.py`: Malaysia-date streak, best streak, and 14-day history.
- `backend/migrations/`: Alembic baseline and schema changes. Production uses migrations, not `create_all`.

## Attendance pipeline

1. The user signs in with Google SSO. The backend issues a JWT, stores a `UserSession`, and sets an `HttpOnly` cookie.
2. The user selects a mosque found through OpenStreetMap. The backend records the coordinates and checks the OSM registry.
3. `POST /v1/capture-sessions` issues a one-time nonce. The backend stores only its SHA-256 hash, with a five-minute TTL.
4. The browser captures a live camera frame, computes a client SHA-256, and submits the image with the nonce, coordinates, and accuracy.
5. The backend consumes the nonce atomically. A replay or a concurrent second use returns `409`.
6. The backend validates the image format, byte size, and pixel count, then computes server SHA-256 and a perceptual hash.
7. Exact duplicates are rejected. Near-duplicates and ambiguous signals become warnings.
8. The backend checks the raw geofence distance. Reported accuracy never extends the 150m pass radius.
9. In production, the backend fetches JAKIM times and checks the 15-minute window. If JAKIM is unavailable, the record goes to `pending_review`.
10. The backend checks the mosque against OSM. If OSM is unavailable or the mosque is not found, the record goes to `pending_review`.
11. Only one `verified` record per user per Malaysia date is allowed. A PostgreSQL row lock serializes concurrent check-ins and owner approvals.
12. The record and verification checks are saved. Evidence is discarded in zero-retention mode, or stored privately when raw evidence is enabled.

## Authentication and sessions

- Google OIDC ID token is verified with the configured `GOOGLE_CLIENT_ID`.
- The backend issues an HS256 JWT containing `sub`, `email`, `ver`, `jti`, `iat`, and `exp`.
- A per-device `UserSession` row supports listing active devices, revoking one device, and revoking other sessions.
- Logout revokes the current device session. Legacy tokens without `jti` increment `token_version`, revoking all older tokens.
- Cookie-authenticated writes require an allowlisted `Origin` header to block CSRF.
- Production refuses to start with a default/short JWT secret, insecure cookie, localhost CORS, empty Google Client ID, or Subuh enforcement disabled.

## Storage and privacy

- Zero-retention is the default: the image is processed in memory and not saved.
- When `STORE_RAW_EVIDENCE=true`, the image is stored with an opaque key in a private R2 bucket, falling back to a private local folder.
- The image content type and extension are derived from the validated image format.
- Account export returns the user's records as JSON. Account deletion removes records, capture sessions, mosques, and stored evidence.
- No public leaderboard, no facial recognition, and no continuous background location tracking.

## Security headers and rate limits

- FastAPI adds CSP, HSTS, X-Frame-Options, Referrer-Policy, Permissions-Policy, and `X-Request-ID` to every response.
- The Vite build generates `_headers` for Cloudflare Pages and copies `404.html` so unknown paths return a real 404.
- Request body limits: `MAX_JSON_BODY_BYTES`, `MAX_UPLOAD_BYTES`, and `MAX_IMAGE_PIXELS`.
- Rate limits cover login, mosque creation, capture sessions, attendance finalise, support requests, and client errors.
- The `/api/mosques` Pages Function caches results per data center, tries Overpass mirrors sequentially, and applies a best-effort per-IP edge limit. Add a Cloudflare WAF rule for a hard guarantee.
- Fonts are self-hosted. The CSP no longer allows Google Fonts; it still allows Google Identity Services.

## Monitoring

- One-line JSON logs for every request: `event`, `request_id`, method, path, status, duration, and client IP.
- `POST /v1/client-errors` accepts bounded frontend error reports and logs them.
- `GET /health` and `GET /readyz` support uptime monitoring.
- GitHub Actions runs frontend typecheck, unit tests, build, Playwright e2e, backend tests, and Ruff.
- `.github/workflows/uptime.yml` checks a configured production URL.

## Capacity

The reference VPS has 2 vCPU and 1.9 GB RAM. A 1280px client capture keeps uploads near 0.3-0.7 MB and protects the server from full phone-camera images.

Exact 200-way simultaneous photo uploads are not realistic and not supported on that host. A staging test with 200 requests started 50ms apart completed 200/200 check-ins in 10 seconds with p95 234ms on one worker. The same test with all 200 requests at once completed only 46/200 before timeouts. Treat the practical target as 200 users spread across the Subuh window, not 200 users uploading in the same instant.

## Third parties

- **JAKIM:** `https://api.waktusolat.app` for zone detection and prayer times.
- **OpenStreetMap Overpass & Photon fallback:** nearby mosque search (`functions/api/mosques.ts` caches results, tries mirrors sequentially with `out center 40` across `node`, `way`, and `relation`, and falls back to a radius-bounded `bbox` Photon search; `src/services/mosqueFinder.ts` has a direct-mirror fallback) and server registry verification.
- **Google Identity Services:** sign-in only.
- **Cloudflare:** Pages hosting, Pages Functions, and optional R2 storage.

## Project layout

```text
backend/app/       FastAPI application and security controls
backend/app/routers auth, attendance, owner, and support routes
backend/migrations Alembic migrations (current head: 0005_support_requests)
backend/tests/     Pytest suites
src/               App shell, entrypoint, and providers
src/features/      auth, checkin, dashboard, landing, pwa
src/services/      API, JAKIM, and mosque discovery clients
src/styles/        Tailwind entry and shared theme helpers
e2e/               Playwright browser tests
functions/         Cloudflare Pages Functions (`/api/mosques` proxy)
public/            Static assets, 404 page, legal pages, fonts, icons, theme-sync.js, headers, published videos
video/             Remotion source (shared theme and components), per-video exports, previews, thumbnails, and archive assets
scripts/           Backup and operational tooling
docs/              Architecture, API, operations, security, threat model
```
