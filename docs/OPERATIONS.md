# Operations

This runbook covers deployment, migrations, monitoring, backups, and incidents for JomSubuh. Installation steps are in [Installation](INSTALLATION.md).

## Service map

| Component | Host | Purpose |
| :--- | :--- | :--- |
| PWA | Cloudflare Pages | React app, Workbox service worker, privacy and terms pages |
| Mosque proxy | Cloudflare Pages Function | Cached Overpass proxy (`out center 40`) that races mirrors in parallel, Photon `bbox` fallback, and a per-IP edge limit |
| API | FastAPI host | Auth, attendance verification, records, owner review |
| Database | PostgreSQL or SQLite | Users, sessions, mosques, records, checks, support requests, audit events, rate limits |
| Evidence storage | Cloudflare R2 or local folder | Optional raw photos |
| External data | JAKIM and OpenStreetMap | Prayer times and mosque data |

## Production checklist

- `ENVIRONMENT=production`.
- `JWT_SECRET_KEY` is unique and at least 32 characters.
- `GOOGLE_CLIENT_ID` matches the frontend `VITE_GOOGLE_CLIENT_ID`.
- `CORS_ORIGINS` and `TRUSTED_HOSTS` are exact production values.
- `TRUST_PROXY_HEADERS=true` only behind a trusted proxy.
- Caddy accepts origin traffic only from the current Cloudflare IP ranges. Run `deploy/vps/update-cloudflare-allowlist.sh` weekly so certificate renewal and normal Cloudflare traffic keep working.
- `ENFORCE_SUBUH_WINDOW=true`.
- `SESSION_COOKIE_SECURE=true`.
- `SESSION_COOKIE_SAMESITE=none` only when frontend and API are on different sites.
- `REQUIRE_MOSQUE_REGISTRY_VERIFICATION=true`.
- `DEFAULT_GEOFENCE_RADIUS_M=150` and `MAX_MOSQUES_PER_USER=100`, unless the deployment has a documented reason to change them.
- `STORE_RAW_EVIDENCE=false` for zero-retention, or a private R2 bucket.
- The API is bound to `127.0.0.1` and only a trusted proxy exposes it.
- The app refuses to start when JWT, cookie, CORS, Google Client ID, or Subuh enforcement is unsafe.

## Deploy frontend

```powershell
$env:VITE_API_BASE_URL='https://api.jomsubuh.tech'
$env:VITE_GOOGLE_CLIENT_ID='...'
npm run build
npx -y wrangler pages deploy dist --project-name=jomsubuh
```

The build generates `dist/_headers` and `dist/404.html` for Cloudflare Pages. The Pages Function in `functions/api/mosques.ts` is deployed with the same project.

The `Deploy Cloudflare Pages` workflow runs on every frontend change. It needs these repository settings:

| Kind | Name | Purpose |
| :--- | :--- | :--- |
| Secret | `CLOUDFLARE_API_TOKEN` | Pages deployment. Create a token with Account > Cloudflare Pages > Edit. |
| Secret | `CLOUDFLARE_ACCOUNT_ID` | Target Cloudflare account. |
| Variable | `VITE_API_BASE_URL` | Backend origin baked into the build. |
| Variable | `VITE_GOOGLE_CLIENT_ID` | Google OAuth client ID baked into the build. |

PWA installs must use `https://jomsubuh.tech` (or the `*.pages.dev` preview domain). Retired aliases such as `jomsubuh.zis3c.dev` are not supported: remove their DNS records and any matching `CORS_ORIGINS` entries.

Add the token without pasting it into a file:

```powershell
gh secret set CLOUDFLARE_API_TOKEN --repo zis3c/JomSubuh
```

The workflow stops with a clear error when a Cloudflare credential is missing.

The `Deploy backend` workflow runs for changes under `backend/app`, `backend/migrations`, `backend/requirements*.txt`, `backend/alembic.ini`, or `backend/Dockerfile`. It needs these repository secrets:

| Secret | Purpose |
| :--- | :--- |
| `VPS_HOST` | Backend server address. |
| `VPS_USER` | SSH user with permission to run Docker Compose. |
| `VPS_SSH_KEY` | Private SSH key for that user. |

The job backs up PostgreSQL, copies the runtime files, rebuilds the API image, restarts the API, waits for `/health`, and reconnects Caddy. Test and documentation changes do not trigger it. Both deployment jobs use the GitHub `production` environment, so each deployment creates an environment record in GitHub. That history is expected.

## Deploy backend

### Docker and PostgreSQL

```powershell
$env:POSTGRES_PASSWORD='...'
$env:JWT_SECRET_KEY='...'
$env:GOOGLE_CLIENT_ID='...'
$env:CORS_ORIGINS='https://jomsubuh.tech'
$env:OWNER_EMAILS='owner@jomsubuh.tech'
docker compose -f docker-compose.prod.yml up -d --build
```

The image runs migrations and starts uvicorn as a non-root user. The API is published on `127.0.0.1:8000`; terminate TLS at Cloudflare, nginx, or the platform load balancer. Keep `TRUST_PROXY_HEADERS=true` only when that proxy overwrites the client IP headers.

### Manual

```powershell
$env:PYTHONPATH='backend'
backend\.venv\Scripts\alembic.exe -c backend\alembic.ini upgrade head
backend\.venv\Scripts\uvicorn.exe app.main:app --host 0.0.0.0 --port 8000
```

## Database and migrations

Production uses PostgreSQL and Alembic. The app skips `create_all` in production.

```powershell
backend\.venv\Scripts\alembic.exe -c backend\alembic.ini upgrade head
```

The current head is `0005_support_requests`. It adds the support request table after the session and iOS PWA handoff migrations. Run the migration before deploying the matching frontend and backend. Without it, support requests, sessions, or the Safari handoff code do not work on a fresh database.

Back up the database before a migration. Test data-changing migrations on a staging copy.

## Backups

The production VPS runs `/opt/jomsubuh-backend/backup_db.sh` daily at 03:15 through cron. It writes `pg_dump` archives to `/opt/jomsubuh-backend/backups`, keeps 14 days, and never stores passwords in the archive.

For local development:

```powershell
powershell -File scripts\backup.ps1 -OutDir D:\backups\jomsubuh
```

- SQLite uses the online backup API.
- PostgreSQL uses `pg_dump --format=custom`.
- Local evidence is zipped when present.
- Backups older than 30 days are removed.

Restore SQLite by stopping the API and replacing `jomsubuh.db`. Restore PostgreSQL with `pg_restore` against the production database. Test a restore before relying on the backup.

When `TRUST_PROXY_HEADERS=true`, keep the API port bound to `127.0.0.1` and let Caddy or Cloudflare overwrite the client IP headers. Never expose `8000` directly.

## Logs and monitoring

The API writes one JSON object per request to stderr with `event`, `request_id`, method, path, status, duration, and client IP. Keep at least 30 days and alert on `request_failed` and repeated `5xx`.

- `GET /health` reports status and feature flags.
- `GET /readyz` checks the database and returns `503` when unavailable.
- `POST /v1/client-errors` collects bounded frontend errors.
- Set the GitHub repository variable `PRODUCTION_HEALTH_URL` to the `/readyz` URL. The uptime workflow checks it every 15 minutes.

Never log request bodies, cookies, authorization headers, or evidence images.

## Rate limits

| Endpoint | Limit |
| :--- | :--- |
| `POST /v1/auth/google` | 120/min per IP |
| `POST /v1/auth/handoff` | 5/min per user |
| `POST /v1/auth/handoff/redeem` | 30/min per IP |
| `POST /v1/mosques` | 20/min per user |
| `POST /v1/capture-sessions` | 20/min per user |
| `POST /v1/attendance/finalise` and `/check-in` | 15/min per user |
| `POST /v1/support` | 5/min per user |
| `POST /v1/client-errors` | 30/min per IP |

Limits are database-backed and shared across workers. PostgreSQL advisory locks serialize each bucket, and a periodic cleanup removes rows older than one hour. Authenticated endpoints use per-user buckets so a mosque Wi-Fi NAT does not put every user in one bucket. Set `TRUST_PROXY_HEADERS=true` only when a trusted proxy overwrites the forwarding headers.

## Cloudflare Pages Function

`functions/api/mosques.ts` caches Overpass results per data center for 300 seconds (120 seconds for the Photon fallback), races the Overpass mirrors in parallel (`Promise.any`, fastest healthy mirror wins), and applies a best-effort limit of 60 requests per minute per IP. The Cache API is per data center and the limit is not a hard guarantee under parallel bursts. Add a Cloudflare WAF rate-limit rule for `/api/*` to enforce a hard limit at the edge.

## Data and privacy

Zero-retention is the default. When raw evidence is enabled, use a private R2 bucket and protect the credentials. Account export and deletion are available in the app. Do not copy production evidence or student data into development or CI.

## Key rotation

### JWT secret

Generate a new secret of 32+ random characters, update `JWT_SECRET_KEY`, and restart the API. All existing sessions become invalid.

### Google OAuth

Rotate the Web Client in Google Cloud Console, update `GOOGLE_CLIENT_ID` and `VITE_GOOGLE_CLIENT_ID`, then rebuild and redeploy the frontend. Verify the authorized origins.

### R2 credentials

Create a token with the same bucket permissions, update `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY`, restart the API, and verify a raw evidence read and write when that mode is enabled.

### Owner emails

Update `OWNER_EMAILS` and restart the API. Verify that only the intended account can open the Owner Inspector.

## Incident response

1. Check `/readyz` and recent `request_failed` logs.
2. Verify database disk space and connection limits.
3. Confirm JAKIM and Overpass availability. Records go to `pending_review` when they fail.
4. If a secret leaked, rotate `JWT_SECRET_KEY` (invalidates sessions) and the affected provider keys.
5. Restore the latest backup if data corruption is confirmed.
6. Record the timeline and follow-up actions in the incident issue.

Do not ask users to share credentials, session tokens, or evidence photos in a public issue.
