# JomSubuh

![React](https://img.shields.io/badge/React-19.x-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-7.x-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8.x-646CFF?logo=vite&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind_CSS-4.x-38B2AC?logo=tailwindcss&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-Ready-orange?logo=pwa&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?logo=fastapi&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)
[![CI](https://github.com/zis3c/JomSubuh/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/zis3c/JomSubuh/actions/workflows/ci.yml)
[![Security](https://github.com/zis3c/JomSubuh/actions/workflows/security.yml/badge.svg?branch=main)](https://github.com/zis3c/JomSubuh/actions/workflows/security.yml)

<p align="center">
  <img src="./public/icon.svg" alt="JomSubuh" width="96" />
</p>

JomSubuh is a lightweight PWA for building a consistent Subuh prayer habit at **any surau or mosque chosen by the user**. Prayer times come from JAKIM, nearby mosques are discovered through OpenStreetMap, and attendance evidence is verified by a FastAPI backend. The project is open source under the MIT License.

**Live app:** [jomsubuh.tech](https://jomsubuh.tech)

> [!IMPORTANT]
> JomSubuh is an independent project. It is not an official JAKIM app, not an official portal of any mosque, and is not endorsed by any university. Prayer times come from the JAKIM API and mosque data comes from OpenStreetMap.

> [!NOTE]
> By default, evidence photos are processed in server memory and are not retained after verification. Device location is sent to JAKIM and OpenStreetMap for prayer times and mosque discovery. Sessions use a secure `HttpOnly` cookie. See the [Privacy Notice](https://jomsubuh.tech/privacy) and [Terms](https://jomsubuh.tech/terms).

## Core Features

### Prayer times and mosques

- **Subuh only:** a 15-minute window after the Subuh azan until Syuruk, using JAKIM times.
- **Automatic zone detection:** the JAKIM zone is resolved from device coordinates and reused on later visits.
- **Any mosque:** nearby surau and mosques are found through a cached OpenStreetMap Overpass proxy that races mirrors in parallel, with a radius-bounded Photon fallback and nearest-first deduplication, plus distance and Google Maps directions.
- **Registry verification:** mosque coordinates are checked against OSM before a record can become `verified`. If OSM is unavailable, the record goes to `pending_review`.

### Attendance and records

- **Live camera only:** in-app capture through `getUserMedia`, with no gallery upload.
- **Server verification:** one-time nonce challenge, Pillow image checks, `SHA-256`, perceptual hash for near-duplicate photos, a 150m geofence, and the JAKIM prayer window.
- **One record per day:** only one `verified` record per user for each Malaysia date (UTC+8).
- **Streaks and badges:** 14-day history, current streak, best streak, and private badges with no public leaderboard.
- **Monthly calendar:** daily status for `verified`, `pending_review`, and `rejected` records.

### Account and privacy

- **Google SSO only:** OIDC verification on the server. No passwords are stored.
- **HttpOnly sessions:** per-device session tracking, revoke a device, revoke other sessions, and token revocation.
- **Export and delete:** JSON export and full account deletion including records and evidence.
- **Support inbox:** users can send issue, attendance, question, or suggestion messages. Owners can resolve them in the Owner Inspector.
- **Owner Inspector:** the deployment owner can review, approve, or reject `pending_review` records and manage support requests.

### PWA and UI

- **Installable PWA:** installable from a mobile browser, with a Workbox service worker and an offline shell.
- **PWA sign-in code:** installed apps on iOS, Android, and desktop sign in with an 8-digit code generated in the browser. The browser and the installed app can stay open together; only one tab per browser context is active.
- **Bilingual:** Bahasa Melayu and English.
- **Themes:** dark and light, synced across the legal pages via `theme-sync.js`.
- **Responsive:** designed for phones first.

## Tutorial

[![JomSubuh tutorial preview](video/exports/tutorial/preview.gif)](public/videos/tutorial/jomsubuh-tutorial.mp4)

The preview above is an 11-second sped-up walkthrough covering all 4 steps (sign in & location, Subuh overview, live camera check-in, and verification). Click it to open the full 18-second walkthrough with click cues, also embedded on the landing page. The walkthrough is in Malay.

### Install PWA & Sign In

[![JomSubuh PWA install preview](video/exports/install-pwa/preview.gif)](public/videos/install-pwa/jomsubuh-install-pwa.mp4)

This guide shows how to install JomSubuh as a PWA from Android Chrome or iPhone Safari, generate an 8-digit PWA Sign-In Code in browser Settings, and sign in inside the installed app. Click the preview to open the full MP4 video, also available under the **Cara Pasang PWA** tab on the landing page.

## How It Works

1. The browser resolves the JAKIM zone and nearby mosques from the device location.
2. The user opens the live camera and captures a Subuh photo inside the allowed window.
3. The backend checks the one-time nonce, image, duplicate hashes, 150m geofence, JAKIM window, and mosque registry.
4. The verified record updates the calendar, streak, and badge state. Photos are discarded by default.

## Security

- Verification happens on the server, never on the client.
- One-time camera nonces and duplicate image checks.
- The geofence is fixed server-side at 150m. Clients cannot widen it, and reported accuracy never extends it.
- Each user is capped at 100 saved mosques to bound data growth.
- Input limits for JSON size, upload size, and image pixel count.
- Shared rate limiting backed by PostgreSQL locks and periodic cleanup.
- The `/api/mosques` edge proxy is cached and rate-limited. Add a Cloudflare WAF rule for a hard edge limit.
- The app refuses to start in production when security configuration is incomplete.
- Security headers, CSP, HSTS, and `HttpOnly` cookies in production.
- The production API is bound to loopback behind a trusted proxy, and the Docker backend runs as a non-root user.

See the [Threat Model](docs/THREAT_MODEL.md) and [Security Policy](docs/SECURITY.md) for details.

## Tech Stack

**Frontend**

- React 19, TypeScript 7, Vite 8, Tailwind CSS 4
- `vite-plugin-pwa` with Workbox
- Self-hosted Plus Jakarta Sans
- Lucide React, Lenis
- Vitest and Playwright

**Backend**

- Python 3.12, FastAPI, SQLAlchemy 2
- SQLite for development, PostgreSQL for production
- Alembic migrations
- Google OIDC (`google-auth`), PyJWT
- Pillow for image processing
- Ruff for linting

**Infrastructure**

- Cloudflare Pages, Pages Functions, and `_headers`
- Cloudflare R2 private bucket (optional)
- Docker Compose for the backend and PostgreSQL
- GitHub Actions, Dependabot, and an uptime workflow

## Quick Start

Requirements:

- Node.js `^20.19.0` or `>=22.12.0` (v22 recommended)
- Python 3.12+
- npm

```powershell
npm install
Copy-Item .env.example .env

python -m venv backend\.venv
backend\.venv\Scripts\pip.exe install -r backend\requirements-dev.txt
Copy-Item backend\.env.example backend\.env

$env:PYTHONPATH="backend"
backend\.venv\Scripts\alembic.exe -c backend\alembic.ini upgrade head
backend\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

In a second terminal:

```powershell
npm run dev
```

Open `http://localhost:5173`. Without a Google Client ID, the sign-in button uses the dev account `dev:jemaah@jomsubuh.tech`. For real Google SSO, set the same `VITE_GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_ID`.

Full guide: [Installation](docs/INSTALLATION.md).

## Project Structure

```text
JomSubuh/
├── backend/
│   ├── app/                 # FastAPI, auth, verification, storage, JAKIM, OSM
│   ├── migrations/          # Alembic
│   ├── tests/               # Pytest
│   ├── Dockerfile
│   ├── requirements.txt
│   └── requirements-dev.txt
├── docs/                    # Architecture, API, operations, security, threat model
├── e2e/                     # Playwright
├── functions/               # Cloudflare Pages mosque proxy
├── public/                  # Icons, fonts, 404 page, legal pages, theme-sync.js, published videos
├── scripts/                 # Backup and tooling
├── video/                   # Remotion source, exports, previews, thumbnails, and archive assets
├── src/
│   ├── components/          # Shared components
│   ├── features/            # auth, checkin, dashboard, landing, pwa
│   ├── services/            # API client, JAKIM, mosque finder
│   ├── styles/              # Tailwind entry and theme helpers
│   └── utils/
├── docker-compose.prod.yml
├── package.json
├── playwright.config.ts
└── vite.config.ts
```

## Documentation

| Document | Contents |
| :--- | :--- |
| [Installation](docs/INSTALLATION.md) | Local setup, environment, database, deployment, Docker, troubleshooting. |
| [Architecture](docs/ARCHITECTURE.md) | Frontend and backend components, data flow, auth, attendance pipeline, storage. |
| [API Reference](docs/API.md) | Endpoints, payloads, status codes, rate limits, and auth. |
| [Threat Model](docs/THREAT_MODEL.md) | Assets, trust boundaries, threats, mitigations, residual risks, control map. |
| [Operations](docs/OPERATIONS.md) | Deployment, migrations, backups, monitoring, key rotation, incidents, production checklist. |
| [Security model](docs/SECURITY.md) | Security controls, limitations, and private reporting. |
| [Contributing](docs/CONTRIBUTING.md) | How to contribute, tests, and commit style. |
| [Security policy](SECURITY.md) | Private vulnerability reporting. |
| [Video projects](video/README.md) | Remotion source, render commands, exports, and thumbnails. |
| [Changelog](CHANGELOG.md) | Release history. |
| [Privacy Notice](https://jomsubuh.tech/privacy) | Data collected, purpose, third parties, retention. |
| [Terms](https://jomsubuh.tech/terms) | Terms of use. |
| [Security Page](https://jomsubuh.tech/security) | User-facing security summary. |

## Production

The full checklist is in [Operations](docs/OPERATIONS.md). In short:

- Set `ENVIRONMENT=production`, a 32+ character JWT secret, secure cookies, HTTPS CORS origins, a Google Client ID, and `ENFORCE_SUBUH_WINDOW=true`.
- Use PostgreSQL and run `alembic upgrade head` before starting.
- Build the frontend with `VITE_API_BASE_URL` pointing to the HTTPS API.
- Configure backups, logs, `/readyz`, an uptime monitor, and the non-root Docker image.
- The app refuses to start when production security configuration is incomplete.

## Contributing

Read [Contributing](docs/CONTRIBUTING.md). By participating you agree to the [Code of Conduct](CODE_OF_CONDUCT.md). Before opening a pull request:

```powershell
npm run lint
npm run typecheck
npm test
npm run test:e2e
$env:PYTHONPATH="backend"; backend\.venv\Scripts\pytest.exe backend\tests -q
backend\.venv\Scripts\ruff.exe check --config backend\ruff.toml backend\app backend\tests
cd video; npx tsc --noEmit; cd ..
```

## Reporting security issues

Do not open a public issue for a security vulnerability. Report it privately as described in the [Security Policy](SECURITY.md). Never include credentials, session tokens, or real photos in a report.

## License

MIT. See [LICENSE](LICENSE). The tutorial video, audio, and visual assets are part of the project unless a file says otherwise.

## Acknowledgements

- JAKIM and `api.waktusolat.app` for prayer time data.
- OpenStreetMap and the Overpass providers for mosque data.
- Google Identity Services for sign-in.
- Cloudflare for hosting, R2, and Pages Functions.
